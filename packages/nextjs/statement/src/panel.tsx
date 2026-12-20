"use client";

import { formatMoney } from "@invoice-builder/nextjs-invoice/status";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import type { StatementActionState } from "./actions";
import type { StatementPanelData, StatementView } from "./service";
import { GlassButton } from "@invoice-builder/nextjs-app-shell";

type Tone = "neutral" | "success" | "critical";

const POLL_MS = 3000;

const LABELS: Record<StatementView["status"], { label: string; tone: Tone }> = {
  requested: { label: "Generating", tone: "neutral" },
  generated: { label: "Ready", tone: "success" },
  sending: { label: "Sending", tone: "neutral" },
  sent: { label: "Sent", tone: "success" },
  failed: { label: "Failed", tone: "critical" },
};

const STATUS_LINES: Record<StatementView["status"], (view: StatementView) => string> = {
  requested: () => "Generating the statement PDF. This page updates when it is ready.",
  generated: () => "The statement is ready to download or email.",
  sending: () => "Sending the statement email.",
  sent: (view) => `Emailed to ${view.sentTo}.`,
  failed: (view) =>
    `${view.failureStage === "sending" ? "Sending" : "Generating"} the statement failed. ${view.failureMessage}.`,
};

type Action = () => Promise<StatementActionState>;

interface StatementPanelProps {
  data: StatementPanelData;
  generateAction: Action;
  retryAction: Action;
  sendAction: Action;
  downloadHref: string;
}

/** A button that runs one statement action and shows its error where the user is looking. */
function ActionForm({ action, label, busy }: Readonly<{ action: Action; label: string; busy: string }>) {
  const [state, formAction, pending] = useActionState<StatementActionState>(() => action(), undefined);
  return (
    <form action={formAction}>
      <GlassButton type="submit" disabled={pending}>
        {pending ? busy : label}
      </GlassButton>
      {state ? <p role="alert">{state.error}</p> : null}
    </form>
  );
}

/**
 * The customer's statement of open invoices: generate, download, email, and retry what failed.
 * Status is announced through a live region, and the page refreshes itself while work is in flight.
 */
/** The email button for a statement that is ready, or a note when the customer has nowhere to send it. */
function EmailAction({ action, recipient, sent }: Readonly<{ action: Action; recipient: string | null; sent: boolean }>) {
  if (!recipient) {
    return <p role="note">Add a contact or an email address to this customer to email the statement.</p>;
  }
  return <ActionForm action={action} label={sent ? `Send again to ${recipient}` : `Email to ${recipient}`} busy="Sending…" />;
}

export function StatementPanel({ data, generateAction, retryAction, sendAction, downloadHref }: Readonly<StatementPanelProps>) {
  const router = useRouter();
  const { statement, recipient } = data;
  const inFlight = statement?.status === "requested" || statement?.status === "sending";

  useEffect(() => {
    if (!inFlight) {
      return;
    }
    const timer = setInterval(() => router.refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [inFlight, router]);

  if (!statement) {
    return (
      <section aria-labelledby="customer-statement">
        <h2 id="customer-statement">Statement</h2>
        <p>No statement yet. A statement lists the customer&apos;s open invoices and their total balance.</p>
        <ActionForm action={generateAction} label="Generate statement" busy="Requesting…" />
      </section>
    );
  }

  const badge = LABELS[statement.status];
  const failed = statement.status === "failed";
  return (
    <section aria-labelledby="customer-statement">
      <h2 id="customer-statement">Statement</h2>
      <p>
        <span className={`ib-badge ib-badge--${badge.tone}`}>{badge.label}</span>
      </p>
      <div role={failed ? "alert" : "status"} aria-live={failed ? "assertive" : "polite"}>
        {STATUS_LINES[statement.status](statement)}
      </div>
      <dl className="ib-totals">
        <div>
          <dt>Open invoices</dt>
          <dd>{statement.invoices.length}</dd>
        </div>
        <div>
          <dt>Total balance</dt>
          <dd>{formatMoney(statement.balance, statement.currency)}</dd>
        </div>
      </dl>
      {statement.invoices.length === 0 ? (
        <p>No open invoices</p>
      ) : (
        <table className="ib-table">
          <caption className="ib-visually-hidden">Open invoices on the statement, oldest first</caption>
          <thead>
            <tr>
              <th scope="col">Invoice</th>
              <th scope="col">Created</th>
              <th scope="col">Status</th>
              <th scope="col">Amount</th>
            </tr>
          </thead>
          <tbody>
            {statement.invoices.map((line) => (
              <tr key={line.id}>
                <th scope="row" data-label="Invoice">
                  <a href={`/invoices/${line.id}/edit`}>{line.id}</a>
                </th>
                <td data-label="Created">{line.createdAt}</td>
                <td data-label="Status">
                  <span className={`ib-badge ib-badge--${line.status === "overdue" ? "critical" : "warning"}`}>
                    {line.status === "overdue" ? "Overdue" : "Due soon"}
                  </span>
                </td>
                <td data-label="Amount">{formatMoney(line.amount, statement.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {statement.hasPdf && !inFlight ? <p><a href={downloadHref}>Download PDF</a></p> : null}
      {failed ? <ActionForm action={retryAction} label="Retry" busy="Retrying…" /> : null}
      {statement.status === "generated" || statement.status === "sent" ? (
        <EmailAction action={sendAction} recipient={recipient} sent={statement.status === "sent"} />
      ) : null}
      {!inFlight && !failed ? (
        <ActionForm action={generateAction} label="Generate new statement" busy="Requesting…" />
      ) : null}
    </section>
  );
}
