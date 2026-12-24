import type { ChargeResult } from "@invoice-builder/nextjs-payments";
import { runDueAutopay } from "./autopay-run";
import type { Schedule, ScheduleStore } from "./schedule";

const schedule = (id: string, customerId: string): Schedule => ({
  id,
  ownerId: "u1",
  customerId,
  amountMinor: 1200,
  currency: "EUR",
  intervalMonths: 1,
  nextDueAt: new Date("2026-03-10T00:00:00Z"),
});

function run(results: Record<string, ChargeResult>) {
  const advance = vi.fn<(owner: string, schedule: Schedule) => Promise<boolean>>(async () => true);
  const store = { due: vi.fn(async () => Object.keys(results).map((id) => schedule(id, `c-${id}`))), advance };
  const draft = vi.fn();
  const charge = vi.fn(async (_owner: string, request: { invoiceId: string }) => results[request.invoiceId]);
  const summary = runDueAutopay("u1", new Date("2026-03-11T00:00:00Z"), store as unknown as ScheduleStore, charge, draft);
  return { summary, advance, charge, store };
}

describe("runDueAutopay", () => {
  it("charges each due schedule for its period and advances the ones that settled", async () => {
    const { summary, advance, charge, store } = run({
      ok: { status: "succeeded", chargeRef: "ch", duplicate: false },
      bad: { status: "failed", reason: "card_declined", duplicate: false },
      off: { status: "skipped", reason: "autopay-off" },
      slow: { status: "pending" },
    });
    expect(await summary).toEqual({ succeeded: 1, failed: 1, skipped: 1, pending: 1, draftsCreated: 0, draftsFailed: 0 });
    expect(store.due).toHaveBeenCalledWith("u1", new Date("2026-03-11T00:00:00Z"));
    expect(charge).toHaveBeenCalledWith("u1", {
      customerId: "c-ok",
      invoiceId: "ok",
      period: "2026-03",
      amountMinor: 1200,
      currency: "EUR",
    });
    expect(advance.mock.calls.map(([, s]) => s.id)).toEqual(["ok", "bad"]);
  });

  it("does nothing when nothing is due", async () => {
    expect(await run({}).summary).toEqual({ succeeded: 0, failed: 0, skipped: 0, pending: 0, draftsCreated: 0, draftsFailed: 0 });
  });
});
