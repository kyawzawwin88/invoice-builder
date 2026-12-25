import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

export const SYNC_TEXT = defineMessages(
  {
    intro: "{Terms} are copied one way, from the provider into this app, when you choose Sync now. Nothing is sent back, and a record that was already synced is updated, never added twice.",
    conflictRule:
      "A synced {term} keeps your edits. When you changed a field here and the provider changed it to a different value, your value stays and the difference is listed as a conflict. When you did not change the field, the provider's value is applied.",
    notSetUp: "{provider} is not set up for this app. Ask the person who runs this app to add its client credentials, then come back.",
    connect: "Connect {provider}",
    connected: "Connected",
    syncNow: "Sync now",
    retry: "Retry sync",
    noSync: "No sync yet.",
    mapping: "Field mapping",
    notSynced: "Not synced",
    saveMapping: "Save mapping",
    disconnect: "Disconnect {provider}",
  },
  {
    intro: "“ယခု စင့်ခ်လုပ်မည်” ကို ရွေးသောအခါ {term} များကို ဝန်ဆောင်မှုပေးသူထံမှ ဤအက်ပ်သို့ တစ်လမ်းသွား ကူးယူပါသည်။ ဘာမျှ ပြန်မပို့ပါ။ စင့်ခ်လုပ်ပြီးသား မှတ်တမ်းကို ထပ်မထည့်ဘဲ အသစ်ပြင်ဆင်ပါသည်။",
    conflictRule:
      "စင့်ခ်လုပ်ထားသော {term} တွင် သင်ပြင်ဆင်ထားသည်များ ဆက်ရှိနေပါမည်။ အချက်အလက်တစ်ခုကို သင် ဤနေရာတွင် ပြောင်းထားပြီး ဝန်ဆောင်မှုပေးသူကလည်း အခြားတန်ဖိုးသို့ ပြောင်းထားပါက သင့်တန်ဖိုးကို ထားပြီး ကွဲလွဲချက်ကို စာရင်းပြပါမည်။ သင် မပြောင်းထားပါက ဝန်ဆောင်မှုပေးသူ၏ တန်ဖိုးကို အသုံးပြုပါမည်။",
    notSetUp: "ဤအက်ပ်အတွက် {provider} ကို မပြင်ဆင်ရသေးပါ။ အက်ပ်ကို စီမံသူအား client credential များ ထည့်ရန် ပြောပြီးမှ ပြန်လာပါ။",
    connect: "{provider} နှင့် ချိတ်ဆက်မည်",
    connected: "ချိတ်ဆက်ထားသည်",
    syncNow: "ယခု စင့်ခ်လုပ်မည်",
    retry: "ထပ်မံ စင့်ခ်လုပ်မည်",
    noSync: "စင့်ခ် မလုပ်ရသေးပါ။",
    mapping: "အချက်အလက်ကွက် တွဲဆက်မှု",
    notSynced: "စင့်ခ် မလုပ်ပါ",
    saveMapping: "တွဲဆက်မှုကို သိမ်းမည်",
    disconnect: "{provider} နှင့် အဆက်ဖြတ်မည်",
  },
);
