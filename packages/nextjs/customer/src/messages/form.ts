import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

export const FORM_TEXT = defineMessages(
  {
    saved: "{Term} saved",
    added: "{Term} added",
    saveAnyway: "Save anyway",
    cancel: "Cancel",
    noDefault: "No default",
    required: "(required)",
  },
  {
    saved: "{Term} ကို သိမ်းပြီးပါပြီ",
    added: "{Term} ကို ထည့်ပြီးပါပြီ",
    saveAnyway: "မည်သို့ပင်ဖြစ်စေ သိမ်းမည်",
    cancel: "မလုပ်တော့ပါ",
    noDefault: "မူလတန်ဖိုး မသတ်မှတ်ပါ",
    required: "(လိုအပ်သည်)",
  },
);

export const EDIT_TEXT = defineMessages(
  {
    edit: "Edit",
    title: "Edit {term}",
    save: "Save {term}",
    saved: "{Term} saved.",
    discard: "Discard your unsaved changes?",
  },
  {
    edit: "ပြင်ဆင်ရန်",
    title: "{term} ကို ပြင်ဆင်ရန်",
    save: "{term} ကို သိမ်းမည်",
    saved: "{Term} ကို သိမ်းပြီးပါပြီ။",
    discard: "မသိမ်းရသေးသော ပြောင်းလဲချက်များကို ပယ်ဖျက်မလား။",
  },
);
