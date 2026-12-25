"use client";

import { formatDay, formatMoney } from "@invoice-builder/nextjs-invoice/status";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import type { StatementActionState } from "./actions";
import { useFailureToast } from "./failure-toast";
import type { StatementPanelData, StatementView } from "./service";
import { ConfirmSubmitButton, GlassButton, Toast, type ConfirmRequest } from "@invoice-builder/nextjs-app-shell";

type Tone = "neutral" | "success" | "critical";

const POLL_MS = 3000;

const LABELS: Record<StatementView["status"], { label: string; tone: Tone }> = {
  requested: { label: "Generating", tone: "neutral" },
  generated: { label: "Ready", tone: "success" },
  sending: { label: "Sending", tone: "neutral" },
  sent: { label: "Sent", tone: "success" },
  failed: { label: "Failed", tone: "critical" },
};

type StatusLine = (view: StatementView, data: StatementPanelData) => string;

const lastSentLine = ({ lastSent }: StatementPanelData) =>
  lastSent ? `Last sent ${formatDay(lastSent.at)} to ${lastSent.to}.` : "Not sent yet.";

const STATUS_LINES: Record<StatementView["status"], StatusLine> = {
  requested: () => "Generating the statement PDF. This page updates when it is ready.",
  generated: (_view, data) => `Ready to download or email. ${lastSentLine(data)}`,
  sending: () => "Sending the statement email.",
  sent: (_view, data) => lastSentLine(data),
  // The reason is in the Toast; this line only says what to do next.
  failed: () => "Press Retry to try again.",
};

const GENERATE_NOTE = "A statement PDF of the customer's open invoices and their total balance is generated.";

type Action = () => Promise<StatementActionState>;

interface StatementPanelProps {
  data: StatementPanelData;
  generateAction: Action;
  retryAction: Action;
  sendAction: Action;
  downloadHref: string;
}

interface ActionFormProps {
  action: Action;
  label: string;
  busy: string;
  secondary?: boolean;
  /** Asked before the action runs; without it the button acts at once. */
  confirmation?: ConfirmRequest;
}

/** A button that runs one statement action; the panel reports its error. */
function ActionForm({ action, label, busy, secondary, confirmation }: Readonly<ActionFormProps>) {
  const [, formAction, pending] = useActionState<StatementActionState>(() => action(), undefined);
  const variant = secondary ? "glass" : "accent";
  const text = pending ? busy : label;
  return (
    <form action={formAction}>
      {confirmation ? (
        <ConfirmSubmitButton variant={variant} disabled={pending} confirmation={confirmation}>
          {text}
        </ConfirmSubmitButton>
      ) : (
        <GlassButton type="submit" variant={variant} disabled={pending}>
          {text}
        </GlassButton>
      )}
    </form>
  );
}

/** Each currency's balance; they are never added together. */
const totalsText = (balances: StatementView["balances"]) =>
  balances.map(({ amount, currency }) => formatMoney(amount, currency)).join(" and ");

/** What the statement covers, and where the next email goes when the status line does not say it. */
function StatementNote({ statement, data }: Readonly<{ statement: StatementView; data: StatementPanelData }>) {
  const { recipient, lastSent } = data;
  const count = statement.invoices.length;
  const covers =
    count === 0
      ? "No open invoices on it."
      : `Covers ${count} open ${count === 1 ? "invoice" : "invoices"}, ${totalsText(statement.balances)} in total.`;
  return (
    <>
      <p className="ib-action-card__note">
        {covers}
        {recipient && recipient !== lastSent?.to ? ` Emails go to ${recipient}.` : null}
      </p>
      {recipient ? null : (
        <p role="note" className="ib-action-card__note">
          Add a contact or an email address to this customer to email the statement.
        </p>
      )}
    </>
  );
}

type StatementActionsProps = Omit<StatementPanelProps, "data"> & { statement: StatementView; recipient: string | null };

/** The actions the statement's status allows, with one primary: retry, then email, then a new statement. */
function StatementActions(props: Readonly<StatementActionsProps>) {
  const { statement, recipient, generateAction, retryAction, sendAction, downloadHref } = props;
  const { status, hasPdf } = statement;
  if (status === "requested" || status === "sending") {
    return null;
  }
  const failed = status === "failed";
  const emailNext = status === "generated" && recipient !== null;
  return (
    <div className="ib-action-card__actions">
      {hasPdf ? <GlassButton href={downloadHref}>Download PDF</GlassButton> : null}
      {failed ? <ActionForm action={retryAction} label="Retry" busy="Retrying…" /> : null}
      {!failed && recipient !== null ? (
        <ActionForm
          action={sendAction}
          label={emailNext ? "Email statement" : "Send again"}
          busy="Sending…"
          secondary={!emailNext}
          confirmation={{
            title: "Email statement?",
            description: `The statement is emailed to ${recipient}.`,
            confirmLabel: "Send email",
          }}
        />
      ) : null}
      {failed ? null : (
        <ActionForm
          action={generateAction}
          label="Generate new statement"
          busy="Requesting…"
          secondary={emailNext}
          confirmation={{ title: "Generate a new statement?", description: GENERATE_NOTE, confirmLabel: "Generate" }}
        />
      )}
    </div>
  );
}

function StatementCard({ data, ...actions }: Readonly<StatementPanelProps>) {
  const { statement, recipient } = data;
  if (!statement) {
    return (
      <div className="ib-card ib-action-card">
        <p className="ib-action-card__text">
          No statement yet. A statement lists the customer&apos;s open invoices and their total balance.
        </p>
        <ActionForm
          action={actions.generateAction}
          label="Generate statement"
          busy="Requesting…"
          confirmation={{ title: "Generate statement?", description: GENERATE_NOTE, confirmLabel: "Generate" }}
        />
      </div>
    );
  }
  const badge = LABELS[statement.status];
  return (
    <div className="ib-card ib-action-card">
      <div className="ib-action-card__text">
        <div>
          <span className={`ib-badge ib-badge--${badge.tone}`}>{badge.label}</span>{" "}
          <span role="status">
            {STATUS_LINES[statement.status](statement, data)}
          </span>
        </div>
        <StatementNote statement={statement} data={data} />
      </div>
      <StatementActions {...actions} statement={statement} recipient={recipient} />
    </div>
  );
}

/**
 * The customer's statement of open invoices: generate, download, email, and retry what failed.
 * Status is announced through a live region, failures through an error Toast, and the page refreshes
 * itself while work is in flight.
 */
export function StatementPanel(props: Readonly<StatementPanelProps>) {
  const router = useRouter();
  const { toast, track, dismiss } = useFailureToast(props.data.statement);
  const status = props.data.statement?.status;
  const inFlight = status === "requested" || status === "sending";

  useEffect(() => {
    if (!inFlight) {
      return;
    }
    const timer = setInterval(() => router.refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [inFlight, router]);

  return (
    <section aria-labelledby="customer-statement">
      <h2 id="customer-statement">Statement</h2>
      <StatementCard
        {...props}
        generateAction={track(props.generateAction)}
        retryAction={track(props.retryAction)}
        sendAction={track(props.sendAction)}
      />
      {toast ? (
        <Toast key={toast.key} tone="error" onDismiss={dismiss}>
          {toast.text}
        </Toast>
      ) : null}
    </section>
  );
}
