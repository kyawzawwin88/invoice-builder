// @vitest-environment node
import { STALE_AFTER_MS } from "./service";
import { failedEvent, setupStatementService } from "./service-test-support";
import { subject } from "./test-support";

const { state, published, build } = setupStatementService();

describe("retry after a generation failure", () => {
  it("re-publishes the request for the same statement with fresh content", async () => {
    const service = build();
    await service.generate("u1", "c1");
    const id = published[0].body.statementId as string;
    await service.applyCallback(failedEvent(id));
    state.subjects["u1/c1"] = subject({ invoices: subject().invoices.slice(0, 1) });
    expect(await service.retry("u1", "c1")).toEqual({ ok: true });
    expect(published).toHaveLength(2);
    expect(published[1].body).toMatchObject({ statementId: id, balances: [{ currency: "USD", amount: 5000 }] });
    const { statement } = await service.panel("u1", "c1");
    expect(statement).toMatchObject({ id, status: "requested", balances: [{ currency: "USD", amount: 5000 }] });
    expect(statement).not.toHaveProperty("failureMessage");
  });

  it("fails again visibly when the queue is still down, and can be retried again", async () => {
    const service = build();
    await service.generate("u1", "c1");
    await service.applyCallback(failedEvent(published[0].body.statementId as string));
    state.publishError = new Error("down");
    expect(await service.retry("u1", "c1")).toEqual({
      ok: false,
      error: "The statement could not be queued for generation",
    });
    expect((await service.panel("u1", "c1")).statement?.status).toBe("failed");
    state.publishError = null;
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
    state.subjects["u1/c1"] = null;
    expect(await service.retry("u1", "c1")).toEqual({ ok: false, error: "Customer not found" });
  });
});

describe("retry after no answer or a race", () => {
  it("treats a request that never got an answer as failed after the timeout, and retries it", async () => {
    const service = build();
    await service.generate("u1", "c1");
    state.clock = new Date(state.clock.getTime() + STALE_AFTER_MS);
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
    state.onLoad = () => service.retry("u1", "c1");
    expect(await service.retry("u1", "c1")).toEqual({ ok: false, error: "There is nothing to retry" });
    expect(published).toHaveLength(2);
    expect((await service.panel("u1", "c1")).statement?.status).toBe("requested");
  });
});
