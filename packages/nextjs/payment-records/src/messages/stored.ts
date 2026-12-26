import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/**
 * English messages that are stored on an import, by the services or the Go worker, or returned by
 * shared parsing code. They are stored as they are and translated when a page shows them.
 */
export const STORED_MESSAGES = defineMessages(
  {
    notPositive: "The amount must be greater than 0",
    notWhole: "The amount must be a number with no decimals",
    badNumber: "The amount must be a number with at most {digits} decimals",
    tooBig: "The amount is too large",
    badDate: "The date is not a real {format} date",
    futureDate: "The date cannot be in the future",
    longReference: "The reference is longer than {max} characters",
    longPayer: "The payer is longer than {max} characters",
    badCurrency: "The currency is not supported",
    repeated: "Already imported",
    fileTooLarge: "The file is too large to import. Split it into smaller files.",
    fileTooBig: "The file is larger than {max} KB. Split it into smaller files.",
    openQuote: "The file has a quoted value that is never closed. Check the quotes and try again.",
    noRows: "The file needs a header row and at least one payment row.",
    tooManyRows: "The file has more than {max} payment rows. Split it into smaller files.",
    unreadable: "The file could not be read",
    notStarted: "The import could not be started. Try again.",
    timedOut: "The import took too long. Try again.",
  },
  {
    notPositive: "ငွေပမာဏသည် 0 ထက် ကြီးရပါမည်",
    notWhole: "ငွေပမာဏသည် ဒသမကိန်း မပါသော ဂဏန်း ဖြစ်ရပါမည်",
    badNumber: "ငွေပမာဏသည် ဒသမ {digits} နေရာထက် မပိုသော ဂဏန်း ဖြစ်ရပါမည်",
    tooBig: "ငွေပမာဏ ကြီးလွန်းသည်",
    badDate: "ရက်စွဲသည် မှန်ကန်သော {format} ရက်စွဲ မဟုတ်ပါ",
    futureDate: "ရက်စွဲသည် အနာဂတ်ရက် မဖြစ်ရပါ",
    longReference: "ရည်ညွှန်းချက်သည် စာလုံး {max} လုံးထက် ရှည်နေသည်",
    longPayer: "ငွေပေးသူအမည်သည် စာလုံး {max} လုံးထက် ရှည်နေသည်",
    badCurrency: "ဤငွေကြေးကို မပံ့ပိုးပါ",
    repeated: "ထည့်သွင်းပြီးသား ဖြစ်သည်",
    fileTooLarge: "ဖိုင်ကြီးလွန်း၍ မထည့်သွင်းနိုင်ပါ။ ဖိုင်ငယ်များ ခွဲပါ။",
    fileTooBig: "ဖိုင်သည် {max} KB ထက် ကြီးနေသည်။ ဖိုင်ငယ်များ ခွဲပါ။",
    openQuote: "ဖိုင်တွင် ပိတ်မထားသော မျက်တောင်အဖွင့်ပါ တန်ဖိုး ရှိနေသည်။ မျက်တောင်များကို စစ်ပြီး ထပ်ကြိုးစားပါ။",
    noRows: "ဖိုင်တွင် ခေါင်းစဉ်အတန်းတစ်ခုနှင့် ငွေပေးချေမှုအတန်း အနည်းဆုံး တစ်ခု ပါရပါမည်။",
    tooManyRows: "ဖိုင်တွင် ငွေပေးချေမှုအတန်း {max} ထက် ပိုနေသည်။ ဖိုင်ငယ်များ ခွဲပါ။",
    unreadable: "ဖိုင်ကို ဖတ်၍ မရပါ",
    notStarted: "ထည့်သွင်းခြင်းကို မစတင်နိုင်ပါ။ ထပ်ကြိုးစားပါ။",
    timedOut: "ထည့်သွင်းရန် အချိန်ကြာလွန်းသည်။ ထပ်ကြိုးစားပါ။",
  },
);
