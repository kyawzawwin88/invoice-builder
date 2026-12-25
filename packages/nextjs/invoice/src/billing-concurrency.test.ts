// @vitest-environment node
import { billingDatabase } from "./billing-test-support";
import { createInvoiceStore, type InvoiceStore } from "./store";

const { context, service, draft, stored, numbersTaken } = billingDatabase("billing_race");

/** A store that lets both requests finish their lookup before either writes. */
function bothChecked() {
  const store = createInvoiceStore(context.db);
  const writes: boolean[] = [];
  let waiting = 2;
  let release: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  const wrapped: InvoiceStore = {
    ...store,
    async findBilled(...args) {
      const found = await store.findBilled(...args);
      if ((waiting -= 1) === 0) {
        release();
      }
      await gate;
      return found;
    },
    async writeIssue(...args) {
      const written = await store.writeIssue(...args);
      writes.push(written);
      return written;
    },
  };
  return { store: wrapped, writes };
}

describe("two drafts with one source issued at once", () => {
  it("lets the index decide when both passed the check", async () => {
    const ids = [await draft(["a"]), await draft(["a", "b"])];
    const { store, writes } = bothChecked();
    const results = await Promise.all(ids.map((id) => service(store).issue("u1", id)));
    expect(writes.sort()).toEqual([false, true]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    const lost = results.findIndex((result) => !result.ok);
    expect(results[lost]).toMatchObject({ reason: "incomplete", lineItemErrors: { 0: { description: expect.any(String) } } });
    expect(await stored(ids[lost])).toMatchObject({ status: "draft" });
    expect(await stored(ids[lost])).not.toHaveProperty("number");
    expect(await numbersTaken()).toBe(2);
    await expect(service().issue("u1", ids[1 - lost])).resolves.toEqual(results[1 - lost]);
  });

  it("issues exactly one, round after round", async () => {
    for (let round = 0; round < 10; round += 1) {
      const ids = [await draft([`r${round}`]), await draft([`r${round}`])];
      const results = await Promise.all(ids.map((id) => service().issue("u1", id)));
      expect(results.filter((result) => result.ok)).toHaveLength(1);
    }
  });
});
