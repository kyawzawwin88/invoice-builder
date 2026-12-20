import type { Db } from "mongodb";

const DUPLICATE_KEY = 11000;

/**
 * One document per workspace, `{ _id: ownerId, active }`, counting its active (non-archived)
 * customers. A slot is taken with one conditional `$inc` on that single document, which MongoDB
 * applies atomically on a standalone server, so the admission decision is the write and a slow
 * or stalled request cannot admit past the limit later. The counter may read high (a crash
 * between taking a slot and writing the customer leaves it taken) but never low.
 */
export function createActiveCounter(db: Db, countCustomers: (ownerId: string) => Promise<number>) {
  const counts = db.collection<{ _id: string; active: number }>("customer_active_counts");

  /**
   * The workspace's active customers. A missing counter is built from the customers collection;
   * `_id` is unique, so when two requests build it at once one insert fails and both read the winner.
   */
  async function count(ownerId: string): Promise<number> {
    const existing = await counts.findOne({ _id: ownerId });
    if (existing) {
      return existing.active;
    }
    const active = await countCustomers(ownerId);
    try {
      await counts.insertOne({ _id: ownerId, active });
      return active;
    } catch (error) {
      if ((error as { code?: number }).code !== DUPLICATE_KEY) {
        throw error;
      }
      return count(ownerId);
    }
  }

  return {
    count,

    /**
     * Takes `slots` active customer slots when that stays within `limit`; false, with nothing
     * taken, when it would not. An unlimited plan (`Infinity`) always succeeds.
     */
    async reserve(ownerId: string, slots: number, limit: number): Promise<boolean> {
      await count(ownerId);
      const filter = Number.isFinite(limit) ? { _id: ownerId, active: { $lte: limit - slots } } : { _id: ownerId };
      return (await counts.updateOne(filter, { $inc: { active: slots } })).matchedCount === 1;
    },

    /** Gives `slots` back: for an unused reservation, an archive or a delete. */
    async release(ownerId: string, slots: number): Promise<void> {
      if (slots > 0) {
        await counts.updateOne({ _id: ownerId }, { $inc: { active: -slots } });
      }
    },
  };
}
