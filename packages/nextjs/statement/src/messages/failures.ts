import { defineMessages, translateStored, translator, type Locale } from "@invoice-builder/nextjs-app-shell/i18n";
import { NOT_FOUND, NO_RECIPIENT } from "../types";

/**
 * Failures the services, the worker's answer and background sends store or return in English. They
 * stay as they are in storage and are translated when shown.
 */
export const FAILURE_MESSAGES = defineMessages(
  {
    timedOut: "The statement took too long",
    notGenerated: "The statement PDF could not be generated",
    notQueued: "The statement could not be queued for generation",
    notSent: "The email could not be sent",
    nothingToSend: "There is no generated statement to send",
    alreadyGenerating: "A statement is already being generated",
    nothingToRetry: "There is nothing to retry",
    missingSetting: "Missing required environment variable {name}",
  },
  {
    timedOut: "စာရင်းရှင်းတမ်းအတွက် အချိန်ကြာလွန်းသည်",
    notGenerated: "စာရင်းရှင်းတမ်း PDF ကို မထုတ်နိုင်ပါ",
    notQueued: "စာရင်းရှင်းတမ်း ထုတ်ရန် တန်းစီ၍ မရပါ",
    notSent: "အီးမေးလ် ပို့၍ မရပါ",
    nothingToSend: "ပို့ရန် ထုတ်ပြီးသား စာရင်းရှင်းတမ်း မရှိပါ",
    alreadyGenerating: "စာရင်းရှင်းတမ်းကို ထုတ်လုပ်နေဆဲ ဖြစ်သည်",
    nothingToRetry: "ပြန်ကြိုးစားရန် မရှိပါ",
    missingSetting: "လိုအပ်သော ပတ်ဝန်းကျင် ကိန်းရှင် {name} မရှိပါ",
  },
);

/** Failures that name the person billed, so their English differs between apps too. */
export const BILLED_FAILURES = defineMessages(
  { notFound: "{Term} not found", noRecipient: "This {term} has no email address to send the statement to" },
  { notFound: "{Term}ကို ရှာမတွေ့ပါ", noRecipient: "ဤ{term}တွင် စာရင်းရှင်းတမ်း ပို့ရန် အီးမေးလ်လိပ်စာ မရှိပါ" },
);

/** A stored failure in the language and the term of the page. */
export function failureText(stored: string, locale: Required<Locale>): string {
  const billed = translator(BILLED_FAILURES, locale);
  if (stored === NOT_FOUND) {
    return billed("notFound");
  }
  return stored === NO_RECIPIENT ? billed("noRecipient") : translateStored(FAILURE_MESSAGES, locale.language, stored);
}
