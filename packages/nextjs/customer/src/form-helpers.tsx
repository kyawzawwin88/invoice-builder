import { REQUIRED_FIELDS, type FieldMessages, type FieldName } from "./validation";

/** Props and messages that tie one field to the errors and warnings the server returned for it. */
export function createFieldHelpers(
  errors: FieldMessages,
  warnings: FieldMessages,
  formId: string,
) {

  /** `form` attaches fields that sit outside the form element, such as fields in a tab panel. */
  function describe(name: FieldName) {
    const ids = [errors[name] && `${name}-error`, warnings[name] && `${name}-warning`].filter(
      Boolean,
    );
    return {
      form: formId,
      ...(REQUIRED_FIELDS.includes(name) ? { "aria-required": true } : {}),
      ...(errors[name] ? { "aria-invalid": true } : {}),
      ...(ids.length > 0 ? { "aria-describedby": ids.join(" ") } : {}),
    };
  }

  function error(name: FieldName) {
    return errors[name] ? (
      <p id={`${name}-error`} role="alert">
        {errors[name]}
      </p>
    ) : null;
  }

  function warning(name: FieldName) {
    return warnings[name] ? (
      <output id={`${name}-warning`} className="ib-warning">
        {warnings[name]}
      </output>
    ) : null;
  }

  return { describe, error, warning };
}

export type FieldHelpers = ReturnType<typeof createFieldHelpers>;
