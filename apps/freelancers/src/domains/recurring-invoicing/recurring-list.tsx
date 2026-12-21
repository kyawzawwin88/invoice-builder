"use client";

import { ListDetail } from "@invoice-builder/nextjs-app-shell";
import { RecurringInvoiceForm, type SaveSchedule } from "./recurring-form";
import { EMPTY_SCHEDULE, type ScheduleItem } from "./schedule-form";

interface RecurringInvoicesProps {
  /** Next due first. */
  items: readonly ScheduleItem[];
  saveAction: SaveSchedule;
  removeAction: (scheduleId: string) => Promise<void>;
}

/** The customer's recurring invoices, beside one form that edits the selected one or adds another. */
export function RecurringInvoices({ items, saveAction, removeAction }: Readonly<RecurringInvoicesProps>) {
  return (
    <section aria-labelledby="recurring">
      <h2 id="recurring">Recurring invoices</h2>
      <p>Each one is charged automatically when it falls due, if autopay is on for this customer.</p>
      <ListDetail
        tab="recurring"
        param="schedule"
        label="Recurring invoices"
        items={items}
        empty="No recurring invoices for this customer yet."
        newLabel="New recurring invoice"
        renderItem={({ title, summary, paused }) => (
          <>
            <span>
              <strong>{title}</strong>{" "}
              <span className={`ib-badge ib-badge--${paused ? "neutral" : "success"}`}>{paused ? "Paused" : "Active"}</span>
            </span>
            <span>{summary}</span>
          </>
        )}
        removeAction={removeAction}
        removeQuestion={({ title }) => `Remove “${title}”? It will not be charged again. Past charges stay.`}
        nameOf={({ title }) => `“${title}”`}
        titleOf={(item) => (item ? `Edit ${item.title}` : "Add recurring invoice")}
        valuesOf={(item) => ({ ...(item?.values ?? EMPTY_SCHEDULE) })}
      >
        {(item) => <RecurringInvoiceForm action={saveAction} item={item} />}
      </ListDetail>
    </section>
  );
}
