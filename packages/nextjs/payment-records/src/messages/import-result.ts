import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

export const IMPORT_RESULT_MESSAGES = defineMessages(
  {
    caption: "Rows that were not imported",
    row: "Row",
    reason: "Reason",
    importedOne: "{count} record imported",
    importedMany: "{count} records imported",
    all: "Every row was imported.",
    skippedOne: "{count} row was not imported.",
    skippedMany: "{count} rows were not imported.",
    toQueue: "Go to the review queue",
  },
  {
    caption: "မထည့်သွင်းခဲ့သော အတန်းများ",
    row: "အတန်း",
    reason: "အကြောင်းရင်း",
    importedOne: "မှတ်တမ်း {count} ခု ထည့်သွင်းပြီး",
    importedMany: "မှတ်တမ်း {count} ခု ထည့်သွင်းပြီး",
    all: "အတန်းအားလုံး ထည့်သွင်းပြီးပါပြီ။",
    skippedOne: "အတန်း {count} ခု မထည့်သွင်းခဲ့ပါ။",
    skippedMany: "အတန်း {count} ခု မထည့်သွင်းခဲ့ပါ။",
    toQueue: "စစ်ဆေးရန်စာရင်းသို့ သွားရန်",
  },
);
