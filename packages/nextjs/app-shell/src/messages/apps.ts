import { APPS } from "../catalog";
import { defineMessages } from "../i18n/translate";

/** Keyed by app id. English is the catalog's own name, so the two cannot drift apart. */
export const APP_NAMES = defineMessages(
  {
    freelancers: APPS.freelancers.name,
    "small-business": APPS["small-business"].name,
    recruitment: APPS.recruitment.name,
    "b2b-services": APPS["b2b-services"].name,
    subcontractors: APPS.subcontractors.name,
    "cross-border": APPS["cross-border"].name,
  },
  {
    freelancers: "အလွတ်တန်း လုပ်ကိုင်သူများ",
    "small-business": "အသေးစား လုပ်ငန်းများ",
    recruitment: "အလုပ်ခန့်အပ်ရေး အေဂျင်စီများ",
    "b2b-services": "B2B ဝန်ဆောင်မှု အေဂျင်စီများ",
    subcontractors: "တစ်ဆင့်ခံ ကန်ထရိုက်တာများ",
    "cross-border": "နယ်စပ်ဖြတ်ကျော် လုပ်ငန်းများ",
  },
);

export const APP_USE_CASES = defineMessages(
  {
    freelancers: APPS.freelancers.useCase,
    "small-business": APPS["small-business"].useCase,
    recruitment: APPS.recruitment.useCase,
    "b2b-services": APPS["b2b-services"].useCase,
    subcontractors: APPS.subcontractors.useCase,
    "cross-border": APPS["cross-border"].useCase,
  },
  {
    freelancers: "ပုံမှန် ထပ်ခါ ငွေတောင်းခံလွှာများနှင့် ငွေတောင်းခံမှု လိုက်ကြပ်ခြင်း",
    "small-business": "ကိုယ်တိုင် ငွေတောင်းခံခြင်းနှင့် စာရင်းတိုက်ဆိုင်ခြင်း",
    recruitment: "အချိန်စာရင်းအခြေခံ ငွေတောင်းခံခြင်း",
    "b2b-services": "လုပ်ငန်းအဆင့်အလိုက် ငွေတောင်းခံခြင်း",
    subcontractors: "လုပ်ငန်းပြီးစီးမှုအလိုက် ငွေတောင်းခံခြင်းနှင့် ရရန်ကျန်ငွေများ",
    "cross-border": "ငွေကြေးမျိုးစုံဖြင့် ငွေတောင်းခံခြင်း",
  },
);
