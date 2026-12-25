// @vitest-environment node
import { STATEMENT_EVENTS } from "./contracts";
import { createStatementService } from "./service";
import { failedEvent, generatedEvent, setupStatementService } from "./service-test-support";
import { subject } from "./test-support";

const { state, published, createStore, build, generated } = setupStatementService();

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
      generatedAt: "2026-03-01",
      balances: [{ currency: "USD", amount: 15000 }],
      invoices: [
        { id: "i1", createdAt: "2026-01-05", status: "overdue", currency: "USD", amount: 10000 },
        { id: "i3", createdAt: "2026-02-10", status: "due-soon", currency: "USD", amount: 5000 },
      ],
    });
    const { statement } = await service.panel("u1", "c1");
    expect(statement).toMatchObject({ status: "requested", balances: [{ currency: "USD", amount: 15000 }], hasPdf: false });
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
});

describe("generate after a queueing failure or a finished statement", () => {
  it("marks the statement failed and says so when the event cannot be queued", async () => {
    const service = build();
    state.publishError = new Error("QStash rejected the event (HTTP 500) token=secret");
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
    state.publishError = new Error("Missing required environment variable QSTASH_TOKEN");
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

describe("clock", () => {
  it("uses the real clock by default", async () => {
    const store = createStore();
    const service = createStatementService({
      store,
      loadSubject: async () => subject(),
      publish: async (_destination, body) => {
        published.push({ destination: "", body: JSON.parse(body) });
      },
      workerUrl: () => "w",
      callbackUrl: () => "c",
      notifier: () => state.notifier,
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
