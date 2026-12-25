import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

export const NOTES_TEXT = defineMessages(
  {
    title: "Notes",
    internal: "Internal only. Notes never appear on invoices or emails.",
    empty: "No notes yet.",
    newNote: "New note",
    note: "Note",
    edit: "Edit note",
    add: "Add note",
    save: "Save note",
    saved: "Note saved",
    added: "Note added",
    addedOn: "Added {date}",
    editedOn: ", edited {date}",
  },
  {
    title: "မှတ်စုများ",
    internal: "အတွင်းပိုင်း သုံးရန်သာ ဖြစ်ပါသည်။ မှတ်စုများကို ငွေတောင်းခံလွှာ သို့မဟုတ် အီးမေးလ်များတွင် မပြပါ။",
    empty: "မှတ်စု မရှိသေးပါ။",
    newNote: "မှတ်စုအသစ်",
    note: "မှတ်စု",
    edit: "မှတ်စုကို ပြင်ဆင်ရန်",
    add: "မှတ်စု ထည့်မည်",
    save: "မှတ်စုကို သိမ်းမည်",
    saved: "မှတ်စုကို သိမ်းပြီးပါပြီ",
    added: "မှတ်စု ထည့်ပြီးပါပြီ",
    addedOn: "{date} တွင် ထည့်ခဲ့သည်",
    editedOn: "၊ {date} တွင် ပြင်ခဲ့သည်",
  },
);
