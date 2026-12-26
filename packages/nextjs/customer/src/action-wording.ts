import type { Catalog, Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
import { notFound } from "next/navigation";
import type { CustomerFormState, TextFormState } from "./action-types";
import { FIELD_ERRORS } from "./messages/field-errors";
import { TEXT_ERRORS } from "./messages/text-errors";
import type { CustomerLimit } from "./plan";
import { problemText, type Problem } from "./problem";
import type { TextResult } from "./service";
import type { FieldErrors, FieldValues } from "./validation";

type English = Readonly<Record<string, string>>;

/** Puts what the service returns into the reader's language. */
export function createWording(term: Term) {
  async function shown<E extends English>(catalog: Catalog<E>, problem: Problem<E>) {
    return problemText(catalog, problem, { language: await getLanguage(), term });
  }

  async function shownAll<E extends English, F extends string>(catalog: Catalog<E>, errors: Partial<Record<F, Problem<E>>>) {
    const locale = { language: await getLanguage(), term };
    const entries = Object.entries(errors) as [F, Problem<E>][];
    return Object.fromEntries(entries.map(([field, problem]) => [field, problemText(catalog, problem, locale)])) as Partial<
      Record<F, string>
    >;
  }

  /** Shows validation errors, or the duplicate warnings with the confirm step, beside the entered values. */
  async function failure(
    result: { errors: FieldErrors } | { warnings: FieldErrors } | { limitReached: CustomerLimit },
    values: FieldValues,
  ): Promise<CustomerFormState> {
    if ("limitReached" in result) {
      return { limitReached: result.limitReached, values };
    }
    return "errors" in result
      ? { errors: await shownAll(FIELD_ERRORS, result.errors), values }
      : { warnings: await shownAll(FIELD_ERRORS, result.warnings), values };
  }

  /** Shared by notes and tags: stay on the page with the result, or leave it when the customer is gone. */
  async function textState(result: TextResult, value: string, clear: boolean): Promise<TextFormState> {
    if (result.ok) {
      return { value: clear ? "" : value, saved: true };
    }
    return "notFound" in result ? notFound() : { error: await shown(TEXT_ERRORS, result.error), value };
  }

  return { shownAll, failure, textState };
}

export type Wording = ReturnType<typeof createWording>;
