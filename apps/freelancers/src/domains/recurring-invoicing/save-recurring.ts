import type { Locale } from "@invoice-builder/nextjs-app-shell/i18n";
import { GONE, type createRecurringService } from "./runtime";
import { readScheduleForm, toScheduleInput, type ScheduleFormState } from "./schedule-form";
import { toTemplateInput } from "./template-input";

type Service = Pick<ReturnType<typeof createRecurringService>, "addSchedule" | "getSchedule" | "updateSchedule">;

/**
 * Saves the posted form as a new series template, or over the one in `scheduleId`. The stored
 * record, never the form, says whether that one is a template or a schedule with a typed amount.
 */
export async function saveRecurring(
  service: Service,
  ownerId: string,
  customerId: string,
  formData: FormData,
  locale: Required<Locale>,
): Promise<ScheduleFormState> {
  const values = readScheduleForm(formData);
  const scheduleId = formData.get("scheduleId");
  const id = typeof scheduleId === "string" ? scheduleId : undefined;
  const saved = id === undefined ? undefined : await service.getSchedule(ownerId, customerId, id);
  if (id !== undefined && !saved) {
    return { error: GONE, values };
  }
  const parsed =
    saved && !saved.defaults
      ? toScheduleInput(customerId, values)
      : toTemplateInput(customerId, values, formData, locale);
  if (!parsed.ok) {
    return "error" in parsed
      ? { error: parsed.error, values }
      : { errors: parsed.errors, lineItemErrors: parsed.lineItemErrors, values };
  }
  const result =
    id === undefined
      ? await service.addSchedule(ownerId, parsed.input)
      : await service.updateSchedule(ownerId, id, parsed.input);
  return result.ok ? { saved: true, values } : { error: result.error, values };
}
