import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** Why the import form turns a step away. */
export const ACTION_ERRORS = defineMessages(
  {
    chooseFile: "Choose a CSV file to import.",
    mapOnce: "Map each field to one column only.",
    chooseColumns: "Choose the date column and the amount column.",
    chooseSettings: "Choose the date format and the currency of the file.",
  },
  {
    chooseFile: "ထည့်သွင်းရန် CSV ဖိုင်တစ်ခု ရွေးပါ။",
    mapOnce: "အကွက်တစ်ခုစီကို ကော်လံတစ်ခုတည်းနှင့်သာ ချိတ်ပါ။",
    chooseColumns: "ရက်စွဲကော်လံနှင့် ငွေပမာဏကော်လံကို ရွေးပါ။",
    chooseSettings: "ဖိုင်၏ ရက်စွဲပုံစံနှင့် ငွေကြေးကို ရွေးပါ။",
  },
);

export type ActionErrorKey = keyof typeof ACTION_ERRORS.en;
