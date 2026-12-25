import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

export const PLAN_LIMIT = defineMessages(
  { reached: "You have reached the active {term} limit for the {plan} plan ({limit}). Upgrade your plan to raise the limit." },
  { reached: "{plan} အစီအစဉ်၏ အသုံးပြုဆဲ {term} ကန့်သတ်ချက် ({limit}) ပြည့်သွားပါပြီ။ ကန့်သတ်ချက်ကို တိုးရန် အစီအစဉ်ကို အဆင့်မြှင့်ပါ။" },
);

/** Keyed by plan id; a plan that is not listed keeps the name it was configured with. */
export const PLAN_NAMES = defineMessages(
  { free: "Free", pro: "Pro", unlimited: "Unlimited" },
  { free: "အခမဲ့", pro: "ပရို", unlimited: "အကန့်အသတ်မဲ့" },
);
