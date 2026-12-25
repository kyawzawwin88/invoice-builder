import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

/** Every message the note and tag rules write. */
export const TEXT_ERRORS = defineMessages(
  {
    noteRequired: "Note is required",
    tagRequired: "Tag is required",
    noteTooLong: "Note must be at most {max} characters",
    tagTooLong: "Tag must be at most {max} characters",
    duplicateTag: "This {term} already has that tag",
    conflict: "The {term} changed while you were editing. Try again.",
  },
  {
    noteRequired: "မှတ်စု ဖြည့်ရန် လိုအပ်ပါသည်",
    tagRequired: "တဂ် ဖြည့်ရန် လိုအပ်ပါသည်",
    noteTooLong: "မှတ်စုသည် အများဆုံး စာလုံး {max} လုံးသာ ဖြစ်ရပါမည်",
    tagTooLong: "တဂ်သည် အများဆုံး စာလုံး {max} လုံးသာ ဖြစ်ရပါမည်",
    duplicateTag: "ဤ {term} တွင် ထိုတဂ် ရှိပြီးသားဖြစ်ပါသည်",
    conflict: "သင် ပြင်ဆင်နေစဉ် {term} အချက်အလက် ပြောင်းလဲသွားပါသည်။ ထပ်စမ်းကြည့်ပါ။",
  },
);
