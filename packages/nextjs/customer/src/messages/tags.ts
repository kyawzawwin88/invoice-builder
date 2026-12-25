import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

export const TAGS_TEXT = defineMessages(
  {
    title: "Tags",
    internal: "Internal only. Tags never appear on invoices or emails.",
    empty: "No tags yet.",
    filter: "Filter {terms}",
    removeTitle: "Remove tag {tag}?",
    removeDescription: "You can undo this right after.",
    add: "Add tag",
    added: "Tag added",
    tagName: "Tag {tag}",
  },
  {
    title: "တဂ်များ",
    internal: "အတွင်းပိုင်း သုံးရန်သာ ဖြစ်ပါသည်။ တဂ်များကို ငွေတောင်းခံလွှာ သို့မဟုတ် အီးမေးလ်များတွင် မပြပါ။",
    empty: "တဂ် မရှိသေးပါ။",
    filter: "{term} များကို စစ်ထုတ်မည်",
    removeTitle: "တဂ် {tag} ကို ဖယ်ရှားမလား။",
    removeDescription: "ဖယ်ရှားပြီးနောက် ချက်ချင်း ပြန်ယူနိုင်ပါသည်။",
    add: "တဂ် ထည့်မည်",
    added: "တဂ် ထည့်ပြီးပါပြီ",
    tagName: "တဂ် {tag}",
  },
);
