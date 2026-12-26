import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** What a sync run stores about itself and about the records that failed. */
export const SYNC_ERRORS = defineMessages(
  {
    savedUnreadable: "The saved {provider} connection could not be read. Disconnect and connect again.",
    notSynced: "{provider} could not be synced. Try again.",
    unreadable: "{provider} sent a response that could not be read.",
    unreachable: "{provider} could not be reached. Try again later.",
    rejected: "{provider} rejected the connection. Disconnect and connect again.",
    httpError: "{provider} returned an error (HTTP {status}). Try again later.",
    noOrganisation: "Xero did not share an organisation. Connect again and choose one.",
    noCompany: "QuickBooks Online did not share a company. Connect again and choose one.",
    badShape: "The record did not have the expected shape.",
    notUpdated: "The {term} could not be updated.",
    notCreated: "The {term} could not be created.",
    limitReached: "The active {term} limit for your plan was reached.",
    alreadySynced: "{reasons}. It was already synced from another {provider} record.",
  },
  {
    savedUnreadable: "သိမ်းထားသော {provider} ချိတ်ဆက်မှုကို ဖတ်၍ မရပါ။ အဆက်ဖြတ်ပြီး ပြန်ချိတ်ဆက်ပါ။",
    notSynced: "{provider} ကို စင့်ခ်လုပ်၍ မရပါ။ ထပ်စမ်းကြည့်ပါ။",
    unreadable: "{provider} ပို့လိုက်သော အဖြေကို ဖတ်၍ မရပါ။",
    unreachable: "{provider} ကို ဆက်သွယ်၍ မရပါ။ နောက်မှ ထပ်စမ်းကြည့်ပါ။",
    rejected: "{provider} က ချိတ်ဆက်မှုကို ငြင်းပယ်ခဲ့ပါသည်။ အဆက်ဖြတ်ပြီး ပြန်ချိတ်ဆက်ပါ။",
    httpError: "{provider} က အမှားတစ်ခု ပြန်ပို့ပါသည် (HTTP {status})။ နောက်မှ ထပ်စမ်းကြည့်ပါ။",
    noOrganisation: "Xero က အဖွဲ့အစည်းကို မမျှဝေပါ။ ပြန်ချိတ်ဆက်ပြီး တစ်ခုကို ရွေးပါ။",
    noCompany: "QuickBooks Online က ကုမ္ပဏီကို မမျှဝေပါ။ ပြန်ချိတ်ဆက်ပြီး တစ်ခုကို ရွေးပါ။",
    badShape: "မှတ်တမ်း၏ ပုံစံသည် မျှော်လင့်ထားသည့်အတိုင်း မဟုတ်ပါ။",
    notUpdated: "{term} ကို ပြင်ဆင်၍ မရပါ။",
    notCreated: "{term} ကို ဖန်တီး၍ မရပါ။",
    limitReached: "သင့်အစီအစဉ်၏ အသုံးပြုဆဲ {term} ကန့်သတ်ချက် ပြည့်သွားပါပြီ။",
    alreadySynced: "{reasons}။ ၎င်းကို အခြား {provider} မှတ်တမ်းတစ်ခုမှ စင့်ခ်လုပ်ပြီးသားဖြစ်ပါသည်။",
  },
);
