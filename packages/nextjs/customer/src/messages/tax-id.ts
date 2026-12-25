import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

export const TAX_ID_TEXT = defineMessages(
  {
    valid: "Valid",
    invalid: "Invalid",
    unverified: "Unverified (validation service unavailable)",
    not_checked: "Not checked",
    lastChecked: ", last checked {at}",
  },
  {
    valid: "မှန်ကန်သည်",
    invalid: "မမှန်ကန်ပါ",
    unverified: "အတည်မပြုရသေးပါ (စစ်ဆေးရေးဝန်ဆောင်မှု မရနိုင်ပါ)",
    not_checked: "မစစ်ဆေးရသေးပါ",
    lastChecked: "၊ နောက်ဆုံးစစ်ဆေးချိန် {at}",
  },
);
