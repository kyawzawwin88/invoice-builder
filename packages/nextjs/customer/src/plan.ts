import { englishText } from "./problem";
import { PLAN_LIMIT, PLAN_NAMES } from "./messages/plan";

/** A plan's name and its cap on active (non-archived) customers; `null` means unlimited. */
export interface PlanConfig {
  label: string;
  activeCustomerLimit: number | null;
}

/** The one place plan limits are set. Add a plan or change a limit here. */
export const PLANS = {
  free: { label: PLAN_NAMES.en.free, activeCustomerLimit: 25 },
  pro: { label: PLAN_NAMES.en.pro, activeCustomerLimit: 250 },
  unlimited: { label: PLAN_NAMES.en.unlimited, activeCustomerLimit: null },
} as const satisfies Record<string, PlanConfig>;

export type PlanId = keyof typeof PLANS;
export type Plans = Readonly<Record<string, PlanConfig>>;

/** Used by every workspace that has no stored plan, and by one whose stored plan is unknown. */
export const DEFAULT_PLAN: PlanId = "free";

/** Why a create or unarchive was refused: the plan and the limit it reached. */
export interface CustomerLimit {
  plan: string;
  planLabel: string;
  limit: number;
}

/** The text the create form and customer page show when the limit is reached. */
export function limitMessage({ planLabel, limit }: CustomerLimit): string {
  return englishText(PLAN_LIMIT, { key: "reached", values: { plan: planLabel, limit } });
}
