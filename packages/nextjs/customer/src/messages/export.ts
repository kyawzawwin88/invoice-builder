import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

export const EXPORT_TEXT = defineMessages(
  {
    button: "Export {terms} to CSV",
    downloaded: "Your export was downloaded.",
    notFound: "The export could not be found. Try again.",
  },
  {
    button: "{term} စာရင်းကို CSV ထုတ်မည်",
    downloaded: "ထုတ်ယူထားသော ဖိုင်ကို ဒေါင်းလုဒ်လုပ်ပြီးပါပြီ။",
    notFound: "ထုတ်ယူမှုကို ရှာမတွေ့ပါ။ ထပ်စမ်းကြည့်ပါ။",
  },
);

/** The failures of an export: the job service's, the worker's and the button's own. */
export const EXPORT_ERRORS = defineMessages(
  {
    tooLarge: "There are too many {terms} to export at once. Narrow the list with a search or filter.",
    tooLargeWorker: "There are too many {terms} to export at once. Narrow the list with a filter.",
    queueFailed: "The job could not be queued. Try again.",
    notStarted: "The job could not be started. Try again.",
    timedOut: "The job took too long. Try again.",
    exportNotStarted: "The export could not be started. Try again.",
    exportFailed: "The export failed. Try again.",
  },
  {
    tooLarge: "{term} အရေအတွက် များလွန်းသဖြင့် တစ်ကြိမ်တည်း ထုတ်၍ မရပါ။ ရှာဖွေခြင်း သို့မဟုတ် စစ်ထုတ်ခြင်းဖြင့် စာရင်းကို ချုံ့ပါ။",
    tooLargeWorker: "{term} အရေအတွက် များလွန်းသဖြင့် တစ်ကြိမ်တည်း ထုတ်၍ မရပါ။ စစ်ထုတ်ခြင်းဖြင့် စာရင်းကို ချုံ့ပါ။",
    queueFailed: "လုပ်ငန်းကို တန်းစီထဲ ထည့်၍ မရပါ။ ထပ်စမ်းကြည့်ပါ။",
    notStarted: "လုပ်ငန်းကို စတင်၍ မရပါ။ ထပ်စမ်းကြည့်ပါ။",
    timedOut: "လုပ်ငန်း ကြာလွန်းပါသည်။ ထပ်စမ်းကြည့်ပါ။",
    exportNotStarted: "ထုတ်ယူမှုကို စတင်၍ မရပါ။ ထပ်စမ်းကြည့်ပါ။",
    exportFailed: "ထုတ်ယူမှု မအောင်မြင်ပါ။ ထပ်စမ်းကြည့်ပါ။",
  },
);
