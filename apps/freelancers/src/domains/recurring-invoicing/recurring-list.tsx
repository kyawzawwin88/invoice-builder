"use client";

import { ListDetail } from "@invoice-builder/nextjs-app-shell";
import { useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { RECURRING_MESSAGES } from "./messages";
import { usePauseControl, type SetPaused } from "./pause-control";
import { RecurringInvoiceForm, type SaveSchedule } from "./recurring-form";
import { EMPTY_SCHEDULE, type ScheduleItem, type TemplateText } from "./schedule-form";
import { TemplateForm, templateFormValues } from "./template-form";

interface RecurringInvoicesProps {
  /** Next due first. */
  items: readonly ScheduleItem[];
  /** What a new series starts from. */
  blank: TemplateText;
  saveAction: SaveSchedule;
  removeAction: (scheduleId: string) => Promise<void>;
  pauseAction: SetPaused;
}

/** The customer's recurring invoices, beside one form that edits the selected one or adds another. */
export function RecurringInvoices({ items, blank, saveAction, removeAction, pauseAction }: Readonly<RecurringInvoicesProps>) {
  const pause = usePauseControl(pauseAction);
  const t = useMessages(RECURRING_MESSAGES);
  return (
    <section aria-labelledby="recurring">
      <h2 id="recurring">{t("heading")}</h2>
      <p>{t("intro")}</p>
      <ListDetail
        tab="recurring"
        param="schedule"
        label={t("heading")}
        items={items}
        empty={t("empty")}
        newLabel={t("newLabel")}
        itemActions={pause.actions}
        renderItem={({ id, title, summary, paused }) => (
          <>
            <span>
              <strong>{title}</strong>{" "}
              <span className={`ib-badge ib-badge--${paused ? "neutral" : "success"}`}>{pause.pendingLabel(id) ?? t(paused ? "paused" : "active")}</span>
            </span>
            <span>{summary}</span>
          </>
        )}
        removeAction={removeAction}
        removeQuestion={() => t("removeQuestion")}
        nameOf={({ title }) => `“${title}”`}
        titleOf={(item) => (item ? t("edit", { title: item.title }) : t("add"))}
        valuesOf={(item) =>
          item && !item.template ? { ...item.values } : templateFormValues(item?.values ?? EMPTY_SCHEDULE, item?.template ?? blank)
        }
      >
        {(item) =>
          item && !item.template ? (
            <RecurringInvoiceForm action={saveAction} item={item} />
          ) : (
            <TemplateForm action={saveAction} item={item} blank={blank} />
          )
        }
      </ListDetail>
      {pause.toast}
    </section>
  );
}
