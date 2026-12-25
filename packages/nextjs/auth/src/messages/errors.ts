import { defineMessages } from "@invoice-builder/nextjs-app-shell/i18n";

export const AUTH_ERRORS = defineMessages(
  {
    invalidEmail: "Enter a valid email address",
    passwordTooShort: "Password must be at least {min} characters",
    passwordTooLong: "Password must be at most {max} characters",
    invalidLogin: "Invalid email or password",
    duplicateEmail: "An account with this email already exists",
  },
  {
    invalidEmail: "မှန်ကန်သော အီးမေးလ်လိပ်စာကို ထည့်ပါ",
    passwordTooShort: "စကားဝှက်သည် အနည်းဆုံး စာလုံး {min} လုံး ရှိရပါမည်",
    passwordTooLong: "စကားဝှက်သည် အများဆုံး စာလုံး {max} လုံးသာ ဖြစ်ရပါမည်",
    invalidLogin: "အီးမေးလ် သို့မဟုတ် စကားဝှက် မမှန်ပါ",
    duplicateEmail: "ဤအီးမေးလ်ဖြင့် အကောင့် ရှိပြီးသားဖြစ်ပါသည်",
  },
);

/** What validation and the service return; the server action puts it in the user's language. */
export type AuthErrorKey = keyof (typeof AUTH_ERRORS)["en"];
