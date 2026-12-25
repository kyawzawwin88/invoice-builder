import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** Every message the record rules, service and actions write. */
export const RECORD_ERRORS = defineMessages(
  {
    required: "{field} is required",
    tooLong: "{field} must be at most {max} characters",
    date: "{field} must be a date",
    amount: "{field} must be an amount such as 42.00",
    percent: "{field} must be from 0 to 100 with at most 2 decimals",
    choose: "Choose a {field} from the list",
    reference: "Choose one of this {term}'s {field}s",
    beforeStart: "{field} must not be before the start date",
    unknownKind: "Unknown record type",
    notYours: "Choose one of your {terms}",
    gone: "That {noun} no longer exists",
  },
  {
    required: "{field} ဖြည့်ရန် လိုအပ်ပါသည်",
    tooLong: "{field} သည် အများဆုံး စာလုံး {max} လုံးသာ ဖြစ်ရပါမည်",
    date: "{field} သည် ရက်စွဲ ဖြစ်ရပါမည်",
    amount: "{field} သည် 42.00 ကဲ့သို့သော ငွေပမာဏ ဖြစ်ရပါမည်",
    percent: "{field} သည် 0 မှ 100 အတွင်း၊ ဒသမ အများဆုံး 2 နေရာ ဖြစ်ရပါမည်",
    choose: "စာရင်းထဲမှ {field} ကို ရွေးပါ",
    reference: "ဤ {term} ၏ {field} များထဲမှ တစ်ခုကို ရွေးပါ",
    beforeStart: "{field} သည် စတင်ရက် မတိုင်မီ မဖြစ်ရပါ",
    unknownKind: "မသိသော မှတ်တမ်းအမျိုးအစား ဖြစ်ပါသည်",
    notYours: "သင်၏ {term} များထဲမှ တစ်ဦးကို ရွေးပါ",
    gone: "ထို {noun} မရှိတော့ပါ",
  },
);
