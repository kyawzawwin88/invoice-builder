// @vitest-environment node
import { createRecordingNotifier } from "@invoice-builder/nextjs-notification";
import { STALE_AFTER_MS } from "./service";
import { setupStatementService } from "./service-test-support";
import { subject } from "./test-support";

const { state, published, build, generated } = setupStatementService();

describe("send", () => {
  it("emails the stored PDF to the primary contact and records who got it", async () => {
    const { service } = await generated();
    expect(await service.send("u1", "c1")).toEqual({ ok: true });
    expect(state.notifier.sent).toHaveLength(1);
    expect(state.notifier.sent[0]).toMatchObject({
      to: ["ap@acme.test"],
      cc: [],
      subject: "Statement of open invoices for Acme",
    });
    expect(state.notifier.sent[0].text).toContain("USD 150.00");
    expect(state.notifier.sent[0].attachments).toEqual([
      { filename: "statement.pdf", contentType: "application/pdf", content: "JVBERi0x" },
    ]);
    expect((await service.panel("u1", "c1")).statement).toMatchObject({ status: "sent", sentTo: "ap@acme.test" });
  });

  it("remembers the last email after a newer statement is generated", async () => {
    const { service } = await generated();
    expect((await service.panel("u1", "c1")).lastSent).toBeNull();
    await service.send("u1", "c1");
    const lastSent = { at: state.clock, to: "ap@acme.test" };
    state.clock = new Date(state.clock.getTime() + 60_000);
    await service.generate("u1", "c1");
    expect(await service.panel("u1", "c1")).toMatchObject({ statement: { status: "requested" }, lastSent });
    expect((await service.panel("u2", "c2")).lastSent).toBeNull();
  });

  it("disables sending without a recipient, and says why", async () => {
    state.subjects["u1/c1"] = subject({ recipient: null });
    const { service } = await generated();
    expect((await service.panel("u1", "c1")).recipient).toBeNull();
    expect(await service.send("u1", "c1")).toEqual({
      ok: false,
      error: "This customer has no email address to send the statement to",
    });
    expect(state.notifier.sent).toEqual([]);
  });

  it("refuses another user's customer", async () => {
    const { service } = await generated();
    expect(await service.send("u2", "c1")).toEqual({ ok: false, error: "Customer not found" });
    expect(await service.pdf("u2", "c1")).toBeNull();
    expect(state.notifier.sent).toEqual([]);
  });

  it("has nothing to send before a PDF exists", async () => {
    const service = build();
    expect(await service.send("u1", "c1")).toEqual({ ok: false, error: "There is no generated statement to send" });
    await service.generate("u1", "c1");
    expect(await service.send("u1", "c1")).toEqual({ ok: false, error: "There is no generated statement to send" });
  });

  it("keeps the PDF on a send failure, shows it, and retry resends the stored PDF", async () => {
    const { service } = await generated();
    state.notifierError = new Error("smtp password=hunter2 refused");
    expect(await service.send("u1", "c1")).toEqual({ ok: false, error: "The email could not be sent" });
    const { statement } = await service.panel("u1", "c1");
    expect(statement).toMatchObject({
      status: "failed",
      failureStage: "sending",
      failureMessage: "The email could not be sent",
      hasPdf: true,
    });
    expect(JSON.stringify(statement)).not.toContain("hunter2");
    state.notifierError = null;
    expect(await service.retry("u1", "c1")).toEqual({ ok: true });
    expect(published).toHaveLength(1);
    expect(state.notifier.sent).toHaveLength(1);
    expect((await service.panel("u1", "c1")).statement?.status).toBe("sent");
  });

  it("names a missing mail setting, and only the setting", async () => {
    const { service } = await generated();
    state.notifierError = new Error("Missing required environment variable NOTIFICATION_FROM");
    expect(await service.send("u1", "c1")).toEqual({
      ok: false,
      error: "Missing required environment variable NOTIFICATION_FROM",
    });
  });

  it("does not send twice at once", async () => {
    const { service } = await generated();
    let release = () => {};
    const sent: unknown[] = [];
    state.notifier = {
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
    state.notifier = { send: () => new Promise<void>(() => undefined) } as never;
    void service.send("u1", "c1");
    await vi.waitFor(async () => expect((await service.panel("u1", "c1")).statement?.status).toBe("sending"));
    state.clock = new Date(state.clock.getTime() + STALE_AFTER_MS);
    expect((await service.panel("u1", "c1")).statement).toMatchObject({ status: "failed", failureStage: "sending" });
    state.notifier = createRecordingNotifier();
    expect(await service.retry("u1", "c1")).toEqual({ ok: true });
  });
});
