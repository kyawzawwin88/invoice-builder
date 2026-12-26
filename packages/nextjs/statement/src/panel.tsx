"use client";

import { formatDate, type Language, type Translate } from "@invoice-builder/nextjs-app-shell/i18n";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { formatMoney } from "@invoice-builder/nextjs-invoice/status";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import type { StatementActionState } from "./actions";
import { useFailureToast } from "./failure-toast";
import { ACTION_MESSAGES } from "./messages/actions";
import { PANEL_MESSAGES } from "./messages/panel";
import type { StatementPanelData, StatementView } from "./service";
import { ConfirmSubmitButton, GlassButton, Toast, type ConfirmRequest } from "@invoice-builder/nextjs-app-shell";

type Tone = "neutral" | "success" | "critical";

const POLL_MS = 3000;

const TONES: Record<StatementView["status"], Tone> = {
  requested: "neutral",
  generated: "success",
  sending: "neutral",
  sent: "success",
  failed: "critical",
};

type PanelText = Translate<typeof PANEL_MESSAGES.en>;

const lastSentLine = ({ lastSent }: StatementPanelData, t: PanelText, language: Language) =>
  lastSent ? t("lastSent", { date: formatDate(lastSent.at, language), to: lastSent.to }) : t("notSent");

function statusLine(status: StatementView["status"], data: StatementPanelData, t: PanelText, language: Language) {
  if (status === "requested") {
    return t("requestedLine");
  }
  if (status === "sending") {
    return t("sendingLine");
  }
  if (status === "generated") {
    return t("generatedLine", { lastSent: lastSentLine(data, t, language) });
  }
  // The reason is in the Toast; this line only says what to do next.
  return status === "sent" ? lastSentLine(data, t, language) : t("failedLine");
}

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
const totalsText = (balances: StatementView["balances"], and: string) =>
  balances.map(({ amount, currency }) => formatMoney(amount, currency)).join(and);

/** What the statement covers, and where the next email goes when the status line does not say it. */
function StatementNote({ statement, data }: Readonly<{ statement: StatementView; data: StatementPanelData }>) {
  const t = useMessages(PANEL_MESSAGES);
  const { recipient, lastSent } = data;
  const count = statement.invoices.length;
  const covers =
    count === 0
      ? t("noInvoices")
      : t(count === 1 ? "coversOne" : "coversMany", { count, total: totalsText(statement.balances, t("and")) });
  return (
    <>
      <p className="ib-action-card__note">
        {covers}
        {recipient && recipient !== lastSent?.to ? ` ${t("emailsGoTo", { recipient })}` : null}
      </p>
      {recipient ? null : (
        <p role="note" className="ib-action-card__note">
          {t("addContact")}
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
  const t = useMessages(ACTION_MESSAGES);
  const note = useMessages(PANEL_MESSAGES)("generateNote");
  if (status === "requested" || status === "sending") {
    return null;
  }
  const failed = status === "failed";
  const emailNext = status === "generated" && recipient !== null;
  return (
    <div className="ib-action-card__actions">
      {hasPdf ? <GlassButton href={downloadHref}>{t("download")}</GlassButton> : null}
      {failed ? <ActionForm action={retryAction} label={t("retry")} busy={t("retrying")} /> : null}
      {!failed && recipient !== null ? (
        <ActionForm
          action={sendAction}
          label={emailNext ? t("email") : t("sendAgain")}
          busy={t("sending")}
          secondary={!emailNext}
          confirmation={{
            title: t("emailTitle"),
            description: t("emailDescription", { recipient }),
            confirmLabel: t("sendEmail"),
          }}
        />
      ) : null}
      {failed ? null : (
        <ActionForm
          action={generateAction}
          label={t("generateNew")}
          busy={t("requesting")}
          secondary={emailNext}
          confirmation={{ title: t("generateNewTitle"), description: note, confirmLabel: t("confirmGenerate") }}
        />
      )}
    </div>
  );
}

function StatementCard({ data, ...actions }: Readonly<StatementPanelProps>) {
  const { statement, recipient } = data;
  const t = useMessages(PANEL_MESSAGES);
  const buttons = useMessages(ACTION_MESSAGES);
  const { language } = useLocale();
  if (!statement) {
    return (
      <div className="ib-card ib-action-card">
        <p className="ib-action-card__text">{t("none")}</p>
        <ActionForm
          action={actions.generateAction}
          label={buttons("generate")}
          busy={buttons("requesting")}
          confirmation={{ title: buttons("generateTitle"), description: t("generateNote"), confirmLabel: buttons("confirmGenerate") }}
        />
      </div>
    );
  }
  return (
    <div className="ib-card ib-action-card">
      <div className="ib-action-card__text">
        <div>
          <span className={`ib-badge ib-badge--${TONES[statement.status]}`}>{t(statement.status)}</span>{" "}
          <span role="status">
            {statusLine(statement.status, data, t, language)}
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
  const t = useMessages(PANEL_MESSAGES);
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
      <h2 id="customer-statement">{t("heading")}</h2>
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
