"use client";

import { formatDate, type Translate } from "@invoice-builder/nextjs-app-shell/i18n";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { STATUS_BADGES, formatMoney, OPEN_STATUSES, type InvoiceRow } from "@invoice-builder/nextjs-invoice/status";
import { useActionState } from "react";
import type { PayFormState, SendLinkState } from "./actions";
import type { LinkView, PortalOverview } from "./service";
import { CenteredShell, ConfirmSubmitButton, GlassButton, GlassInput } from "@invoice-builder/nextjs-app-shell";
import { LINKS_MESSAGES } from "./messages/links";
import { PORTAL_MESSAGES } from "./messages/portal";
import { STATUS_MESSAGES } from "@invoice-builder/nextjs-invoice/status";

type SendAction = () => Promise<SendLinkState>;
type RevokeAction = (linkId: string) => Promise<void>;
type PayAction = (invoiceId: string, state: PayFormState, formData: FormData) => Promise<PayFormState>;

const LINK_TONES = { active: "success", expired: "neutral", revoked: "critical" } as const;

interface PortalLinksPanelProps {
  links: readonly LinkView[];
  sendAction: SendAction;
  revokeAction: RevokeAction;
}

type LinksText = Translate<typeof LINKS_MESSAGES.en>;

function LinkRow({ link, revokeAction, t }: Readonly<{ link: LinkView; revokeAction: RevokeAction; t: LinksText }>) {
  const { language } = useLocale();
  return (
    <tr>
      <th scope="row" data-label={t("sentToHeader")}>
        {link.sentTo}
      </th>
      <td data-label={t("sent")}>{formatDate(link.createdAt, language)}</td>
      <td data-label={t("expires")}>{formatDate(link.expiresAt, language)}</td>
      <td data-label={t("status")}>
        <span className={`ib-badge ib-badge--${LINK_TONES[link.state]}`}>{t(link.state)}</span>
      </td>
      <td data-label={t("actions")}>
        {link.state === "active" ? (
          <form action={revokeAction.bind(null, link.id)}>
            <GlassButton type="submit">{t("revoke")}</GlassButton>
          </form>
        ) : null}
      </td>
    </tr>
  );
}

/** On the customer page: send a login link to the customer, and revoke the ones already sent. */
export function PortalLinksPanel({ links, sendAction, revokeAction }: Readonly<PortalLinksPanelProps>) {
  const [state, formAction, pending] = useActionState<SendLinkState>(() => sendAction(), undefined);
  const t = useMessages(LINKS_MESSAGES);
  return (
    <section aria-labelledby="customer-portal">
      <h2 id="customer-portal">{t("heading")}</h2>
      <p>{t("intro")}</p>
      <form action={formAction}>
        <ConfirmSubmitButton
          disabled={pending}
          confirmation={{
            title: t("confirmTitle"),
            description: t("confirmDescription"),
            confirmLabel: t("confirm"),
          }}
        >
          {pending ? t("sending") : t("send")}
        </ConfirmSubmitButton>
      </form>
      {state && "sent" in state ? <output>{t("sentTo", { email: state.sent })}</output> : null}
      {state && "error" in state ? <p role="alert">{state.error}</p> : null}
      {links.length === 0 ? null : (
        <table className="ib-table">
          <caption className="ib-visually-hidden">{t("caption")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("sentToHeader")}</th>
              <th scope="col">{t("sent")}</th>
              <th scope="col">{t("expires")}</th>
              <th scope="col">{t("status")}</th>
              <th scope="col">
                <span className="ib-visually-hidden">{t("actions")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {links.map((link) => (
              <LinkRow key={link.id} link={link} revokeAction={revokeAction} t={t} />
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function PayForm({ invoiceId, payAction }: Readonly<{ invoiceId: string; payAction: PayAction }>) {
  const [state, formAction, pending] = useActionState(payAction.bind(null, invoiceId), undefined);
  const t = useMessages(PORTAL_MESSAGES);
  if (state && "paid" in state) {
    return <output>{t("paid")}</output>;
  }
  return (
    <form action={formAction}>
      <label htmlFor={`pay-${invoiceId}`}>{t("tokenLabel")}</label>
      <GlassInput id={`pay-${invoiceId}`} name="setupToken" autoComplete="off" required aria-describedby={`pay-${invoiceId}-error`} />
      <GlassButton type="submit" disabled={pending}>
        {pending ? t("paying") : t("pay")}
      </GlassButton>
      <p id={`pay-${invoiceId}-error`} role="alert">
        {state?.error}
      </p>
    </form>
  );
}

interface PortalPageProps {
  overview: PortalOverview;
  payAction: PayAction;
  signOutAction: () => Promise<void>;
}

function PortalStatement({ statement }: Readonly<Pick<PortalOverview, "statement">>) {
  const t = useMessages(PORTAL_MESSAGES);
  return (
    <section aria-labelledby="portal-statement">
      <h2 id="portal-statement">{t("statement")}</h2>
      <dl className="ib-totals">
        <div>
          <dt>{t("openInvoices")}</dt>
          <dd>{statement.invoices.length}</dd>
        </div>
        <div>
          <dt>{t("totalBalance")}</dt>
          {statement.balances.map(({ amount, currency }) => (
            <dd key={currency}>{formatMoney(amount, currency)}</dd>
          ))}
        </div>
      </dl>
    </section>
  );
}

/** `payAction` is absent while payment is unavailable, and so is the column. */
function PortalInvoice({ invoice, payAction }: Readonly<{ invoice: InvoiceRow; payAction?: PayAction }>) {
  const { id, status, currency } = invoice;
  const t = useMessages(PORTAL_MESSAGES);
  const statusText = useMessages(STATUS_MESSAGES);
  const { language } = useLocale();
  return (
    <tr>
      <th scope="row" data-label={t("invoice")}>
        {id}
      </th>
      <td data-label={t("created")}>{formatDate(invoice.createdAt, language)}</td>
      <td data-label={t("status")}>
        <span className={`ib-badge ib-badge--${STATUS_BADGES[status].tone}`}>{statusText(status)}</span>
      </td>
      <td className="ib-num" data-label={t("total")}>{formatMoney(invoice.total, currency)}</td>
      <td className="ib-num" data-label={t("balance")}>{formatMoney(invoice.balance, currency)}</td>
      {payAction ? <td data-label={t("payHeader")}>{OPEN_STATUSES.includes(status) ? <PayForm invoiceId={id} payAction={payAction} /> : null}</td> : null}
    </tr>
  );
}

function InvoiceTable({ invoices, payAction }: Readonly<{ invoices: readonly InvoiceRow[]; payAction?: PayAction }>) {
  const t = useMessages(PORTAL_MESSAGES);
  return (
    <table className="ib-table">
      <caption className="ib-visually-hidden">{t("caption")}</caption>
      <thead>
        <tr>
          <th scope="col">{t("invoice")}</th>
          <th scope="col">{t("created")}</th>
          <th scope="col">{t("status")}</th>
          <th scope="col" className="ib-num">
            {t("total")}
          </th>
          <th scope="col" className="ib-num">
            {t("balance")}
          </th>
          {payAction ? <th scope="col">{t("payHeader")}</th> : null}
        </tr>
      </thead>
      <tbody>
        {invoices.map((invoice) => (
          <PortalInvoice key={invoice.id} invoice={invoice} payAction={payAction} />
        ))}
      </tbody>
    </table>
  );
}

function PortalInvoices({ invoices, payAction }: Readonly<{ invoices: readonly InvoiceRow[]; payAction?: PayAction }>) {
  const t = useMessages(PORTAL_MESSAGES);
  return (
    <section className="ib-list-table" aria-labelledby="portal-invoices">
      <div className="ib-list-table__head">
        <h2 id="portal-invoices">{t("invoices")}</h2>
      </div>
      <div className="ib-list-table__body">
        {invoices.length === 0 ? <p className="ib-empty">{t("noInvoices")}</p> : <InvoiceTable invoices={invoices} payAction={payAction} />}
      </div>
    </section>
  );
}

/** What the customer sees: only their own issued invoices and statement, and a pay form where payment is available. */
export function PortalPage({ overview, payAction, signOutAction }: Readonly<PortalPageProps>) {
  const { customerName, paymentAvailable, invoices, statement } = overview;
  const t = useMessages(PORTAL_MESSAGES);
  return (
    <CenteredShell wide>
      <div className="ib-section-head">
        <h1>{customerName}</h1>
        <form action={signOutAction}>
          <GlassButton type="submit" variant="glass">
            {t("signOut")}
          </GlassButton>
        </form>
      </div>
      <PortalStatement statement={statement} />
      <PortalInvoices invoices={invoices} payAction={paymentAvailable ? payAction : undefined} />
    </CenteredShell>
  );
}

/** Shown for a missing, expired or revoked link or session. It reveals nothing about the customer or workspace. */
export function PortalLinkInvalid() {
  const t = useMessages(PORTAL_MESSAGES);
  return (
    <CenteredShell>
      <h1>{t("invalidTitle")}</h1>
      <p>{t("invalidHelp")}</p>
    </CenteredShell>
  );
}
