import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

export const DETAIL_TEXT = defineMessages(
  {
    status: "Status: {status}",
    active: "Active",
    archived: "Archived",
    sections: "{Term} sections",
    details: "Details",
    billingAddress: "Billing address",
    taxIdValidation: "Tax ID validation",
    paymentTerms: "Default payment terms",
    paymentTermsDays: "{days} days",
    taxRate: "Default tax rate",
    limitReached:
      "You have reached the active {term} limit for your plan. Upgrade your plan to raise the limit, then unarchive this {term}.",
    deleteRefused: "This {term} has invoices and cannot be deleted. Archive the {term} instead.",
  },
  {
    status: "အခြေအနေ- {status}",
    active: "အသုံးပြုဆဲ",
    archived: "မော်ကွန်းတင်ထားသည်",
    sections: "{term} ကဏ္ဍများ",
    details: "အသေးစိတ်",
    billingAddress: "ငွေတောင်းခံရန် လိပ်စာ",
    taxIdValidation: "အခွန်မှတ်ပုံတင်အမှတ် စစ်ဆေးချက်",
    paymentTerms: "မူလ ငွေပေးချေရန် သတ်မှတ်ရက်",
    paymentTermsDays: "{days} ရက်",
    taxRate: "မူလ အခွန်နှုန်း",
    limitReached:
      "သင့်အစီအစဉ်၏ အသုံးပြုဆဲ {term} ကန့်သတ်ချက် ပြည့်သွားပါပြီ။ ကန့်သတ်ချက်ကို တိုးရန် အစီအစဉ်ကို အဆင့်မြှင့်ပြီးမှ ဤ {term} ကို မော်ကွန်းမှ ပြန်ထုတ်ပါ။",
    deleteRefused: "ဤ {term} တွင် ငွေတောင်းခံလွှာများ ရှိသောကြောင့် ဖျက်၍ မရပါ။ အစား {term} ကို မော်ကွန်းတင်ပါ။",
  },
);

export const DETAIL_ACTIONS = defineMessages(
  {
    unarchive: "Unarchive",
    unarchiveLabel: "Unarchive {term}",
    archive: "Archive",
    archiveLabel: "Archive {term}",
    archiveTitle: "Archive {name}?",
    archiveDescription: "The {term} is hidden from the default {term} list. You can unarchive them later.",
    delete: "Delete",
    deleteLabel: "Delete {term}",
    deleteTitle: "Delete {name}?",
    deleteDescription: "The {term} is deleted for good.",
  },
  {
    unarchive: "မော်ကွန်းမှ ပြန်ထုတ်မည်",
    unarchiveLabel: "{term} ကို မော်ကွန်းမှ ပြန်ထုတ်မည်",
    archive: "မော်ကွန်းတင်မည်",
    archiveLabel: "{term} ကို မော်ကွန်းတင်မည်",
    archiveTitle: "{name} ကို မော်ကွန်းတင်မလား။",
    archiveDescription: "{term} ကို ပုံမှန် {term} စာရင်းတွင် ဖျောက်ထားပါမည်။ နောက်မှ ပြန်ထုတ်နိုင်ပါသည်။",
    delete: "ဖျက်မည်",
    deleteLabel: "{term} ကို ဖျက်မည်",
    deleteTitle: "{name} ကို ဖျက်မလား။",
    deleteDescription: "{term} ကို အပြီးအပိုင် ဖျက်ပါမည်။",
  },
);
