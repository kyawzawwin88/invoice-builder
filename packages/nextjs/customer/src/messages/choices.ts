import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** The invoice language a customer can be set to. */
export const LANGUAGE_NAMES = defineMessages({ en: "English" }, { en: "အင်္ဂလိပ်" });

export const REMINDER_NAMES = defineMessages(
  {
    none: "No reminders",
    "on-due": "On the due date",
    "after-3": "3 days after due",
    "after-7": "7 days after due",
    "after-14": "14 days after due",
  },
  {
    none: "သတိပေးချက် မပို့ပါ",
    "on-due": "ပေးချေရမည့်ရက်တွင်",
    "after-3": "ပေးချေရမည့်ရက်ကျော်ပြီး 3 ရက်အကြာ",
    "after-7": "ပေးချေရမည့်ရက်ကျော်ပြီး 7 ရက်အကြာ",
    "after-14": "ပေးချေရမည့်ရက်ကျော်ပြီး 14 ရက်အကြာ",
  },
);
