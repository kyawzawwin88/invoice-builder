import { DEFAULT_PLAN, type CustomerLimit, type Plans } from "./plan";
import type { CustomerStore } from "./store";

/** A workspace's plan and its active customer limit; Infinity when the plan is unlimited. */
export type Quota = CustomerLimit;

/** What `work` did with the slots it held: `used` of them now belong to stored customers. */
export interface Outcome<T> {
  value: T;
  used: number;
}

/**
 * The plan rule for active customers. A write that adds active customers first takes slots from
 * the store's per-workspace counter, which refuses past the limit, then writes, and gives back
 * the slots it did not use. The refusal is the counter's atomic update, not a read followed by a
 * write, so overlapping or stalled requests cannot pass the limit.
 */
export function createQuota(store: CustomerStore, plans: Plans) {
  /** The owner's plan and its limit; no stored plan, or an unknown one, is `DEFAULT_PLAN`. */
  async function forOwner(ownerId: string): Promise<Quota> {
    const stored = await store.findPlan(ownerId);
    const plan = stored !== undefined && Object.hasOwn(plans, stored) ? stored : DEFAULT_PLAN;
    const { label, activeCustomerLimit } = plans[plan];
    return { plan, planLabel: label, limit: activeCustomerLimit ?? Infinity };
  }

  /** Active customers the plan still allows (Infinity when unlimited), never below 0. */
  async function remaining(ownerId: string, quota: Quota): Promise<number> {
    return Math.max(0, quota.limit - (await store.countActive(ownerId)));
  }

  /**
   * Takes `slots` and runs `work`, returning its value; null, with nothing written, when the plan
   * has no room. Slots `work` did not use go back, also when it throws. After a throw, a write may
   * still have committed with its acknowledgment lost, so `usedAfterFailure` reads how many slots
   * were used anyway. When that read fails too, every slot is kept: the counter
   * may then refuse a request that would have fit, but never admits past the limit.
   */
  async function hold<T>(
    ownerId: string,
    quota: Quota,
    slots: number,
    work: () => Promise<Outcome<T>>,
    usedAfterFailure: () => Promise<number>,
  ): Promise<T | null> {
    if (!(await store.reserveActive(ownerId, slots, quota.limit))) {
      return null;
    }
    let used = 0;
    try {
      const outcome = await work();
      used = outcome.used;
      return outcome.value;
    } catch (error) {
      used = await usedAfterFailure().catch(() => slots);
      throw error;
    } finally {
      await store.releaseActive(ownerId, slots - used);
    }
  }

  return { forOwner, remaining, hold };
}
