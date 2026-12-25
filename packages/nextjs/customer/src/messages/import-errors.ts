import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** What an upload, the column mapping or the import job can answer, including the Go worker's reasons. */
export const IMPORT_ERRORS = defineMessages(
  {
    chooseFile: "Choose a CSV file to import.",
    fileTooLarge: "The file is larger than {max} KB. Split it into smaller files.",
    openQuote: "The file has a quoted value that is never closed. Check the quotes and try again.",
    noRows: "The file needs a header row and at least one {term} row.",
    noPaymentRows: "The file needs a header row and at least one payment row.",
    tooManyRows: "The file has more than {max} {term} rows. Split it into smaller files.",
    tooManyPaymentRows: "The file has more than {max} payment rows. Split it into smaller files.",
    unreadable: "The file could not be read",
    mapOnce: "Map each {term} field to one column only.",
    tooLargeToImport: "The file is too large to import. Split it into smaller files.",
    queueFailed: "The job could not be queued. Try again.",
    notStarted: "The job could not be started. Try again.",
    applyFailed: "The import could not be completed. Try again.",
    timedOut: "The job took too long. Try again.",
    limitReached: "The active {term} limit for your plan was reached. Upgrade your plan to import more.",
  },
  {
    chooseFile: "ထည့်သွင်းရန် CSV ဖိုင်ကို ရွေးပါ။",
    fileTooLarge: "ဖိုင်သည် {max} KB ထက် ကြီးနေပါသည်။ ဖိုင်ငယ်များအဖြစ် ခွဲပါ။",
    openQuote: "ဖိုင်ထဲတွင် မပိတ်ထားသော မျက်တောင်အဖွင့်အပိတ် ရှိနေပါသည်။ စစ်ဆေးပြီး ထပ်စမ်းကြည့်ပါ။",
    noRows: "ဖိုင်တွင် ခေါင်းစဉ်စာကြောင်းနှင့် {term} စာကြောင်း အနည်းဆုံး တစ်ကြောင်း လိုအပ်ပါသည်။",
    noPaymentRows: "ဖိုင်တွင် ခေါင်းစဉ်စာကြောင်းနှင့် ငွေပေးချေမှု စာကြောင်း အနည်းဆုံး တစ်ကြောင်း လိုအပ်ပါသည်။",
    tooManyRows: "ဖိုင်တွင် {term} စာကြောင်း {max} ထက် ပိုနေပါသည်။ ဖိုင်ငယ်များအဖြစ် ခွဲပါ။",
    tooManyPaymentRows: "ဖိုင်တွင် ငွေပေးချေမှု စာကြောင်း {max} ထက် ပိုနေပါသည်။ ဖိုင်ငယ်များအဖြစ် ခွဲပါ။",
    unreadable: "ဖိုင်ကို ဖတ်၍ မရပါ",
    mapOnce: "{term} အချက်အလက်ကွက် တစ်ခုစီကို ကော်လံ တစ်ခုတည်းနှင့်သာ တွဲပါ။",
    tooLargeToImport: "ဖိုင် ကြီးလွန်းသဖြင့် ထည့်သွင်း၍ မရပါ။ ဖိုင်ငယ်များအဖြစ် ခွဲပါ။",
    queueFailed: "လုပ်ငန်းကို တန်းစီထဲ ထည့်၍ မရပါ။ ထပ်စမ်းကြည့်ပါ။",
    notStarted: "လုပ်ငန်းကို စတင်၍ မရပါ။ ထပ်စမ်းကြည့်ပါ။",
    applyFailed: "ထည့်သွင်းမှုကို အပြီးသတ်၍ မရပါ။ ထပ်စမ်းကြည့်ပါ။",
    timedOut: "လုပ်ငန်း ကြာလွန်းပါသည်။ ထပ်စမ်းကြည့်ပါ။",
    limitReached: "သင့်အစီအစဉ်၏ အသုံးပြုဆဲ {term} ကန့်သတ်ချက် ပြည့်သွားပါပြီ။ ထပ်မံထည့်သွင်းရန် အစီအစဉ်ကို အဆင့်မြှင့်ပါ။",
  },
);
