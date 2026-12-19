// @vitest-environment node
import { MongoClient } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createRecordingNotifier } from "@invoice-builder/nextjs-notification";
import { STATEMENT_EVENTS } from "./contracts";
import { STALE_AFTER_MS, createStatementService, type StatementSubject } from "./service";
import { createStatementStore } from "./store";
import { startMongo, subject } from "./test-support";

let server: MongoMemoryServer;
let client: MongoClient;
let clock = new Date("2026-03-01T10:00:00Z");

const published: { destination: string; body: Record<string, unknown> }[] = [];
let publishError: Error | null = null;
let notifier = createRecordingNotifier();
let notifierError: Error | null = null;
let subjects: Record<string, StatementSubject | null> = {};
let counter = 0;
let onLoad: (() => Promise<unknown>) | null = null;

function build() {
  const store = createStatementStore(client.db(`statement_service_${counter++}`));
  const service = createStatementService({
    store,
    loadSubject: async (ownerId, customerId) => {
      const hook = onLoad;
      onLoad = null;
      await hook?.();
      return subjects[`${ownerId}/${customerId}`] ?? null;
    },
    publish: async (destination, body) => {
      if (publishError) {
        throw publishError;
      }
      published.push({ destination, body: JSON.parse(body) });
    },
    workerUrl: () => "https://worker.test/statements/pdf",
    callbackUrl: () => "https://app.test/api/webhooks/statements",
    notifier: () => {
      if (notifierError) {
        throw notifierError;
      }
      return notifier;
    },
    now: () => clock,
  });
  return service;
}

beforeAll(async () => {
  server = await startMongo();
  client = await new MongoClient(server.getUri()).connect();
});

afterAll(async () => {
  await client.close();
  await server.stop();
});

beforeEach(() => {
  clock = new Date("2026-03-01T10:00:00Z");
  published.length = 0;
  publishError = null;
  notifierError = null;
  onLoad = null;
  notifier = createRecordingNotifier();
  subjects = { "u1/c1": subject(), "u2/c2": subject({ customerName: "Other Co" }) };
});

const generatedEvent = (statementId: string, ownerId = "u1", pdf = "JVBERi0x") =>
  ({ event: STATEMENT_EVENTS.generated, statementId, ownerId, pdfBase64: pdf }) as const;
const failedEvent = (statementId: string, ownerId = "u1") =>
  ({ event: STATEMENT_EVENTS.failed, statementId, ownerId, reason: "Could not render" }) as const;

async function generated(service = build()) {
  await service.generate("u1", "c1");
  const id = published[0].body.statementId as string;
  await service.applyCallback(generatedEvent(id));
  return { service, id };
}

describe("generate", () => {
  it("snapshots the open invoices and balance, then publishes the request event to the worker", async () => {
    const service = build();
    expect(await service.generate("u1", "c1")).toEqual({ ok: true });
    expect(published).toHaveLength(1);
    expect(published[0].destination).toBe("https://worker.test/statements/pdf");
    expect(published[0].body).toMatchObject({
      event: STATEMENT_EVENTS.requested,
      ownerId: "u1",
      callbackUrl: "https://app.test/api/webhooks/statements",
      customerName: "Acme",
      currency: "USD",
      generatedAt: "2026-03-01",
      balance: 150,
      invoices: [
        { id: "i1", createdAt: "2026-01-05", status: "overdue", amount: 100 },
        { id: "i3", createdAt: "2026-02-10", status: "due-soon", amount: 50 },
      ],
    });
    const { statement } = await service.panel("u1", "c1");
    expect(statement).toMatchObject({ status: "requested", balance: 150, hasPdf: false });
    expect(statement?.invoices.map((line) => line.id)).toEqual(["i1", "i3"]);
  });

  it("refuses a customer the user does not own and stores nothing", async () => {
    const service = build();
    expect(await service.generate("u1", "c2")).toEqual({ ok: false, error: "Customer not found" });
    expect(await service.generate("u2", "c1")).toEqual({ ok: false, error: "Customer not found" });
    expect(published).toEqual([]);
    expect((await service.panel("u2", "c1")).statement).toBeNull();
  });

  it("does not start a second request while one is in flight", async () => {
    const service = build();
    await service.generate("u1", "c1");
    expect(await service.generate("u1", "c1")).toEqual({ ok: false, error: "A statement is already being generated" });
    expect(published).toHaveLength(1);
  });

  it("marks the statement failed and says so when the event cannot be queued", async () => {
    const service = build();
    publishError = new Error("QStash rejected the event (HTTP 500) token=secret");
    expect(await service.generate("u1", "c1")).toEqual({
      ok: false,
      error: "The statement could not be queued for generation",
    });
    const { statement } = await service.panel("u1", "c1");
    expect(statement).toMatchObject({ status: "failed", failureStage: "generation" });
    expect(JSON.stringify(statement)).not.toContain("secret");
  });

  it("names a missing setting, and only the setting", async () => {
    const service = build();
    publishError = new Error("Missing required environment variable QSTASH_TOKEN");
    expect(await service.generate("u1", "c1")).toEqual({
      ok: false,
      error: "Missing required environment variable QSTASH_TOKEN",
    });
  });

  it("allows a new statement after the previous one finished", async () => {
    const { service } = await generated();
    expect(await service.generate("u1", "c1")).toEqual({ ok: true });
    expect(published).toHaveLength(2);
    expect((await service.panel("u1", "c1")).statement?.status).toBe("requested");
  });
});

describe("applyCallback", () => {
  it("stores the PDF once and ignores duplicate deliveries", async () => {
    const service = build();
    await service.generate("u1", "c1");
    const id = published[0].body.statementId as string;
    expect(await service.applyCallback(generatedEvent(id))).toBe("applied");
    expect(await service.applyCallback(generatedEvent(id, "u1", "AAAA"))).toBe("ignored");
    expect((await service.pdf("u1", "c1"))?.toString()).toBe("%PDF-1");
    expect((await service.panel("u1", "c1")).statement).toMatchObject({ status: "generated", hasPdf: true });
  });

  it("records a worker failure with its safe reason", async () => {
    const service = build();
    await service.generate("u1", "c1");
    const id = published[0].body.statementId as string;
    expect(await service.applyCallback(failedEvent(id))).toBe("applied");
    expect((await service.panel("u1", "c1")).statement).toMatchObject({
      status: "failed",
      failureStage: "generation",
      failureMessage: "Could not render",
    });
    expect(await service.applyCallback(failedEvent(id))).toBe("ignored");
  });

  it("only updates the statement whose id and owner match the request", async () => {
    const service = build();
    await service.generate("u1", "c1");
    const id = published[0].body.statementId as string;
    expect(await service.applyCallback(generatedEvent(id, "u2"))).toBe("ignored");
    expect(await service.applyCallback(failedEvent(id, "u2"))).toBe("ignored");
    expect(await service.applyCallback(generatedEvent("0".repeat(24)))).toBe("ignored");
    expect((await service.panel("u1", "c1")).statement?.status).toBe("requested");
  });
});

describe("retry after a generation failure", () => {
  it("re-publishes the request for the same statement with fresh content", async () => {
    const service = build();
    await service.generate("u1", "c1");
    const id = published[0].body.statementId as string;
    await service.applyCallback(failedEvent(id));
    subjects["u1/c1"] = subject({ invoices: subject().invoices.slice(0, 1) });
    expect(await service.retry("u1", "c1")).toEqual({ ok: true });
    expect(published).toHaveLength(2);
    expect(published[1].body).toMatchObject({ statementId: id, balance: 50 });
    const { statement } = await service.panel("u1", "c1");
    expect(statement).toMatchObject({ id, status: "requested", balance: 50 });
    expect(statement).not.toHaveProperty("failureMessage");
  });

  it("fails again visibly when the queue is still down, and can be retried again", async () => {
    const service = build();
    await service.generate("u1", "c1");
    await service.applyCallback(failedEvent(published[0].body.statementId as string));
    publishError = new Error("down");
    expect(await service.retry("u1", "c1")).toEqual({
      ok: false,
      error: "The statement could not be queued for generation",
    });
    expect((await service.panel("u1", "c1")).statement?.status).toBe("failed");
    publishError = null;
    expect(await service.retry("u1", "c1")).toEqual({ ok: true });
  });

  it("has nothing to retry when there is no statement or it did not fail", async () => {
    const service = build();
    expect(await service.retry("u1", "c1")).toEqual({ ok: false, error: "There is nothing to retry" });
    await service.generate("u1", "c1");
    expect(await service.retry("u1", "c1")).toEqual({ ok: false, error: "There is nothing to retry" });
  });

  it("refuses when the customer is no longer owned", async () => {
    const service = build();
    await service.generate("u1", "c1");
    await service.applyCallback(failedEvent(published[0].body.statementId as string));
    subjects["u1/c1"] = null;
    expect(await service.retry("u1", "c1")).toEqual({ ok: false, error: "Customer not found" });
  });

  it("treats a request that never got an answer as failed after the timeout, and retries it", async () => {
    const service = build();
    await service.generate("u1", "c1");
    clock = new Date(clock.getTime() + STALE_AFTER_MS);
    expect((await service.panel("u1", "c1")).statement).toMatchObject({
      status: "failed",
      failureStage: "generation",
      failureMessage: "The statement took too long",
    });
    expect(await service.retry("u1", "c1")).toEqual({ ok: true });
    expect(published).toHaveLength(2);
  });

  it("loses the race to a concurrent retry without publishing twice", async () => {
    const service = build();
    await service.generate("u1", "c1");
    await service.applyCallback(failedEvent(published[0].body.statementId as string));
    onLoad = () => service.retry("u1", "c1");
    expect(await service.retry("u1", "c1")).toEqual({ ok: false, error: "There is nothing to retry" });
    expect(published).toHaveLength(2);
    expect((await service.panel("u1", "c1")).statement?.status).toBe("requested");
  });
});

describe("send", () => {
  it("emails the stored PDF to the primary contact and records who got it", async () => {
    const { service } = await generated();
    expect(await service.send("u1", "c1")).toEqual({ ok: true });
    expect(notifier.sent).toHaveLength(1);
    expect(notifier.sent[0]).toMatchObject({
      to: ["ap@acme.test"],
      cc: [],
      subject: "Statement of open invoices for Acme",
    });
    expect(notifier.sent[0].text).toContain("USD 150.00");
    expect(notifier.sent[0].attachments).toEqual([
      { filename: "statement.pdf", contentType: "application/pdf", content: "JVBERi0x" },
    ]);
    expect((await service.panel("u1", "c1")).statement).toMatchObject({ status: "sent", sentTo: "ap@acme.test" });
  });

  it("disables sending without a recipient, and says why", async () => {
    subjects["u1/c1"] = subject({ recipient: null });
    const { service } = await generated();
    expect((await service.panel("u1", "c1")).recipient).toBeNull();
    expect(await service.send("u1", "c1")).toEqual({
      ok: false,
      error: "This customer has no email address to send the statement to",
    });
    expect(notifier.sent).toEqual([]);
  });

  it("refuses another user's customer", async () => {
    const { service } = await generated();
    expect(await service.send("u2", "c1")).toEqual({ ok: false, error: "Customer not found" });
    expect(await service.pdf("u2", "c1")).toBeNull();
    expect(notifier.sent).toEqual([]);
  });

  it("has nothing to send before a PDF exists", async () => {
    const service = build();
    expect(await service.send("u1", "c1")).toEqual({ ok: false, error: "There is no generated statement to send" });
    await service.generate("u1", "c1");
    expect(await service.send("u1", "c1")).toEqual({ ok: false, error: "There is no generated statement to send" });
  });

  it("keeps the PDF on a send failure, shows it, and retry resends the stored PDF", async () => {
    const { service } = await generated();
    notifierError = new Error("smtp password=hunter2 refused");
    expect(await service.send("u1", "c1")).toEqual({ ok: false, error: "The email could not be sent" });
    const { statement } = await service.panel("u1", "c1");
    expect(statement).toMatchObject({
      status: "failed",
      failureStage: "sending",
      failureMessage: "The email could not be sent",
      hasPdf: true,
    });
    expect(JSON.stringify(statement)).not.toContain("hunter2");
    notifierError = null;
    expect(await service.retry("u1", "c1")).toEqual({ ok: true });
    expect(published).toHaveLength(1);
    expect(notifier.sent).toHaveLength(1);
    expect((await service.panel("u1", "c1")).statement?.status).toBe("sent");
  });

  it("names a missing mail setting, and only the setting", async () => {
    const { service } = await generated();
    notifierError = new Error("Missing required environment variable NOTIFICATION_FROM");
    expect(await service.send("u1", "c1")).toEqual({
      ok: false,
      error: "Missing required environment variable NOTIFICATION_FROM",
    });
  });

  it("does not send twice at once", async () => {
    const { service } = await generated();
    let release = () => {};
    const sent: unknown[] = [];
    notifier = {
      send: async (message: unknown) => {
        sent.push(message);
        await new Promise<void>((resolve) => (release = resolve));
      },
    } as never;
    const first = service.send("u1", "c1");
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(await service.send("u1", "c1")).toEqual({ ok: false, error: "There is no generated statement to send" });
    release();
    expect(await first).toEqual({ ok: true });
    expect(sent).toHaveLength(1);
  });

  it("shows a send that never finished as failed after the timeout, then resends", async () => {
    const { service } = await generated();
    notifier = { send: () => new Promise<void>(() => undefined) } as never;
    void service.send("u1", "c1");
    await vi.waitFor(async () => expect((await service.panel("u1", "c1")).statement?.status).toBe("sending"));
    clock = new Date(clock.getTime() + STALE_AFTER_MS);
    expect((await service.panel("u1", "c1")).statement).toMatchObject({ status: "failed", failureStage: "sending" });
    notifier = createRecordingNotifier();
    expect(await service.retry("u1", "c1")).toEqual({ ok: true });
  });
});

describe("clock", () => {
  it("uses the real clock by default", async () => {
    const store = createStatementStore(client.db(`statement_service_${counter++}`));
    const service = createStatementService({
      store,
      loadSubject: async () => subject(),
      publish: async (_destination, body) => {
        published.push({ destination: "", body: JSON.parse(body) });
      },
      workerUrl: () => "w",
      callbackUrl: () => "c",
      notifier: () => notifier,
    });
    await service.generate("u1", "c1");
    expect(published[0].body.generatedAt).toBe(new Date().toISOString().slice(0, 10));
  });
});

describe("pdf", () => {
  it("is null before generation and for a customer that is not the user's", async () => {
    const service = build();
    await service.generate("u1", "c1");
    expect(await service.pdf("u1", "c1")).toBeNull();
    expect(await service.pdf("u1", "c2")).toBeNull();
  });
});
