"use client";

import { STATUS_BADGES, formatDay, formatMoney, OPEN_STATUSES } from "@invoice-builder/nextjs-invoice/status";
import { useActionState } from "react";
import type { PayFormState, SendLinkState } from "./actions";
import type { LinkView, PortalOverview } from "./service";
import { ConfirmSubmitButton, GlassButton, GlassInput } from "@invoice-builder/nextjs-app-shell";

type SendAction = () => Promise<SendLinkState>;
type RevokeAction = (linkId: string) => Promise<void>;
type PayAction = (invoiceId: string, state: PayFormState, formData: FormData) => Promise<PayFormState>;

const LINK_LABELS = { active: "Active", expired: "Expired", revoked: "Revoked" } as const;
const LINK_TONES = { active: "success", expired: "neutral", revoked: "critical" } as const;

interface PortalLinksPanelProps {
  links: readonly LinkView[];
  sendAction: SendAction;
  revokeAction: RevokeAction;
}

/** On the customer page: send a login link to the customer, and revoke the ones already sent. */
export function PortalLinksPanel({ links, sendAction, revokeAction }: Readonly<PortalLinksPanelProps>) {
  const [state, formAction, pending] = useActionState<SendLinkState>(() => sendAction(), undefined);
  return (
    <section aria-labelledby="customer-portal">
      <h2 id="customer-portal">Client portal</h2>
      <p>Email the customer a secure link to view their invoices and statement and pay open invoices. A link works for 7 days.</p>
      <form action={formAction}>
        <ConfirmSubmitButton
          disabled={pending}
          confirmation={{
            title: "Send portal link?",
            description: "A secure sign-in link is emailed to the customer. It works for 7 days.",
            confirmLabel: "Send link",
          }}
        >
          {pending ? "Sending…" : "Send portal link"}
        </ConfirmSubmitButton>
      </form>
      {state && "sent" in state ? <output>Link emailed to {state.sent}.</output> : null}
      {state && "error" in state ? <p role="alert">{state.error}</p> : null}
      {links.length === 0 ? null : (
        <table className="ib-table">
          <caption className="ib-visually-hidden">Portal links sent to this customer, newest first</caption>
          <thead>
            <tr>
              <th scope="col">Sent to</th>
              <th scope="col">Sent</th>
              <th scope="col">Expires</th>
              <th scope="col">Status</th>
              <th scope="col">
                <span className="ib-visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {links.map((link) => (
              <tr key={link.id}>
                <th scope="row" data-label="Sent to">
                  {link.sentTo}
                </th>
                <td data-label="Sent">{formatDay(link.createdAt)}</td>
                <td data-label="Expires">{formatDay(link.expiresAt)}</td>
                <td data-label="Status">
                  <span className={`ib-badge ib-badge--${LINK_TONES[link.state]}`}>{LINK_LABELS[link.state]}</span>
                </td>
                <td data-label="Actions">
                  {link.state === "active" ? (
                    <form action={revokeAction.bind(null, link.id)}>
                      <GlassButton type="submit">Revoke</GlassButton>
                    </form>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function PayForm({ invoiceId, payAction }: Readonly<{ invoiceId: string; payAction: PayAction }>) {
  const [state, formAction, pending] = useActionState(payAction.bind(null, invoiceId), undefined);
  if (state && "paid" in state) {
    return <output>Paid. Thank you.</output>;
  }
  return (
    <form action={formAction}>
      <label htmlFor={`pay-${invoiceId}`}>Payment method token from the payment provider</label>
      <GlassInput id={`pay-${invoiceId}`} name="setupToken" autoComplete="off" required aria-describedby={`pay-${invoiceId}-error`} />
      <GlassButton type="submit" disabled={pending}>
        {pending ? "Paying…" : "Pay invoice"}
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

/** What the customer sees: only their own issued invoices, their statement, and a pay form per open invoice. */
export function PortalPage({ overview, payAction, signOutAction }: Readonly<PortalPageProps>) {
  const { customerName, currency, invoices, statement } = overview;
  return (
    <main className="ib-portal">
      <h1>{customerName}</h1>
      <form action={signOutAction}>
        <GlassButton type="submit">Sign out</GlassButton>
      </form>
      <section aria-labelledby="portal-statement">
        <h2 id="portal-statement">Statement</h2>
        <dl className="ib-totals">
          <div>
            <dt>Open invoices</dt>
            <dd>{statement.invoices.length}</dd>
          </div>
          <div>
            <dt>Total balance</dt>
            <dd>{formatMoney(statement.balance, currency)}</dd>
          </div>
        </dl>
      </section>
      <section aria-labelledby="portal-invoices">
        <h2 id="portal-invoices">Invoices</h2>
        {invoices.length === 0 ? (
          <p>No invoices yet</p>
        ) : (
          <table className="ib-table">
            <caption className="ib-visually-hidden">Your invoices</caption>
            <thead>
              <tr>
                <th scope="col">Invoice</th>
                <th scope="col">Created</th>
                <th scope="col">Status</th>
                <th scope="col">Amount</th>
                <th scope="col">Pay</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => (
                <tr key={invoice.id}>
                  <th scope="row" data-label="Invoice">
                    {invoice.id}
                  </th>
                  <td data-label="Created">{formatDay(invoice.createdAt)}</td>
                  <td data-label="Status">
                    <span className={`ib-badge ib-badge--${STATUS_BADGES[invoice.status].tone}`}>
                      {STATUS_BADGES[invoice.status].label}
                    </span>
                  </td>
                  <td data-label="Amount">{formatMoney(invoice.amount, currency)}</td>
                  <td data-label="Pay">
                    {OPEN_STATUSES.includes(invoice.status) ? <PayForm invoiceId={invoice.id} payAction={payAction} /> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}

/** Shown for a missing, expired or revoked link or session. It reveals nothing about the customer or workspace. */
export function PortalLinkInvalid() {
  return (
    <main className="ib-portal">
      <h1>This link is no longer valid</h1>
      <p>Links expire after 7 days and can be revoked. Ask the business that invoiced you to send a new one.</p>
    </main>
  );
}
