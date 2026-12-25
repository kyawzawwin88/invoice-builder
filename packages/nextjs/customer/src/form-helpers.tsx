import { useLocale } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { localizeMessage } from "./localize";
import { FIELD_ERRORS } from "./messages/field-errors";
import type { FieldErrors, FieldName } from "./validation";

/** Props and messages that tie one field to the errors and warnings the server returned for it. */
export function useFieldHelpers(
  errors: FieldErrors,
  warnings: FieldErrors,
  formId: string,
) {
  const locale = useLocale();
  const localized = (text: string) => localizeMessage(FIELD_ERRORS, text, locale);

  /** `form` attaches fields that sit outside the form element, such as fields in a tab panel. */
  function describe(name: FieldName) {
    const ids = [errors[name] && `${name}-error`, warnings[name] && `${name}-warning`].filter(
      Boolean,
    );
    return {
      form: formId,
      ...(errors[name] ? { "aria-invalid": true } : {}),
      ...(ids.length > 0 ? { "aria-describedby": ids.join(" ") } : {}),
    };
  }

  function error(name: FieldName) {
    return errors[name] ? (
      <p id={`${name}-error`} role="alert">
        {localized(errors[name])}
      </p>
    ) : null;
  }

  function warning(name: FieldName) {
    return warnings[name] ? (
      <output id={`${name}-warning`} className="ib-warning">
        {localized(warnings[name])}
      </output>
    ) : null;
  }

  return { describe, error, warning };
}

export type FieldHelpers = ReturnType<typeof useFieldHelpers>;
