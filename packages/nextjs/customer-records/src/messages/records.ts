import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

export const SECTION_TEXT = defineMessages(
  {
    none: "No {title} yet.",
    edit: "Edit {noun}",
    save: "Save {noun}",
    add: "Add {noun}",
    remove: "Remove",
    removeLabel: "Remove {noun} {name}",
    removeTitle: "Remove {noun} {name}?",
    removeDescription: "It is removed from this {term}.",
  },
  {
    none: "{title} မရှိသေးပါ။",
    edit: "{noun} ကို ပြင်ဆင်ရန်",
    save: "{noun} ကို သိမ်းမည်",
    add: "{noun} ထည့်မည်",
    remove: "ဖယ်ရှားမည်",
    removeLabel: "{noun} {name} ကို ဖယ်ရှားမည်",
    removeTitle: "{noun} {name} ကို ဖယ်ရှားမလား။",
    removeDescription: "ဤ {term} ထံမှ ဖယ်ရှားပါမည်။",
  },
);

export const RECORD_FORM_TEXT = defineMessages(
  { none: "None", saved: "Saved" },
  { none: "မရှိ", saved: "သိမ်းပြီးပါပြီ" },
);
