import type { ReactNode } from "react";
import { GlassButton } from "@invoice-builder/nextjs-app-shell";
import type { InvoiceDetailData } from "./detail";
import { issueMessages } from "./issuance-notices";
import type { StoredLineItem } from "./line-items";
import { PaymentHistorySection, type ReversePaymentAction } from "./payment-history";
import { formatDay } from "./status";
import { StatusBadges } from "./status-badges";
import { computeTotals, formatMoney, formatUnitPrice } from "./totals";
import { TotalsSummary } from "./totals-summary";
import type { IssuanceIssues } from "./validation";

const dayOrDash = (date?: Date) => (date ? formatDay(date) : "–");

type Field = readonly [label: string, value: ReactNode, className?: string];

function Details({ id, title, fields }: Readonly<{ id: string; title: string; fields: readonly Field[] }>) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <dl className="ib-details">
        {fields.map(([label, value, className]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={className}>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function settlementFields({ currency, settlement }: InvoiceDetailData): Field[] {
  if (!settlement) {
    return [];
  }
  return [
    ["Settlement currency", settlement.currency],
    ["Exchange rate", `1 ${currency} = ${settlement.rate} ${settlement.currency}`],
    ["Rate date", formatDay(new Date(settlement.rateDate))],
  ];
}

function billingFields(invoice: InvoiceDetailData, customerName: string): Field[] {
  const number: Field[] = invoice.number ? [["Invoice number", invoice.number]] : [];
  return [
    ...number,
    ["Seller name", invoice.sellerName ?? "–"],
    ["Seller billing address", invoice.sellerBillingAddress ?? "–", "ib-address"],
    ["Customer", customerName],
    ["Billing address", invoice.billingAddress, "ib-address"],
    ["Currency", invoice.currency],
    ...settlementFields(invoice),
    ["Payment terms", `${invoice.paymentTerms} days`],
    ["Tax rate", invoice.taxRate === null ? "–" : `${invoice.taxRate}%`],
  ];
}

function dateFields({ createdAt, issuedAt, dueDate, paidAt }: InvoiceDetailData): Field[] {
  return [
    ["Created", formatDay(createdAt)],
    ["Issued", dayOrDash(issuedAt)],
    ["Due", dayOrDash(dueDate)],
    ["Paid", dayOrDash(paidAt)],
  ];
}

function LineRow({ item, currency }: Readonly<{ item: StoredLineItem; currency: string }>) {
  return (
    <tr>
      <th scope="row">{item.description}</th>
      <td data-label="Qty" className="ib-num">
        {item.quantity}
      </td>
      <td data-label="Unit price" className="ib-num">
        {formatUnitPrice(item.unitPrice, currency)}
      </td>
      <td data-label="Amount" className="ib-num">
        {formatMoney(computeTotals([item], currency, null).subtotal, currency)}
      </td>
    </tr>
  );
}

function LineTable({ lineItems, currency }: Readonly<Pick<InvoiceDetailData, "lineItems" | "currency">>) {
  if (lineItems.length === 0) {
    return (
      <div className="ib-empty">
        <p>This invoice has no line items.</p>
      </div>
    );
  }
  return (
    <div className="ib-list-table">
      <div className="ib-list-table__body">
        <table className="ib-table">
          <caption className="ib-visually-hidden">Line items</caption>
          <thead>
            <tr>
              <th scope="col">Description</th>
              <th scope="col" className="ib-num">
                Qty
              </th>
              <th scope="col" className="ib-num">
                Unit price
              </th>
              <th scope="col" className="ib-num">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {lineItems.map((item, index) => (
              <LineRow key={index} item={item} currency={currency} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Everything still stopping the draft from being issued. */
function Outstanding({ issues }: Readonly<{ issues: IssuanceIssues }>) {
  return (
    <section className="ib-card ib-panel" aria-labelledby="issuance-errors">
      <div className="ib-panel__head">
        <h2 id="issuance-errors">Before you can issue</h2>
      </div>
      <ul>
        {issueMessages(issues).map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
    </section>
  );
}

function voidFields({ reason, by, at }: NonNullable<InvoiceDetailData["voided"]>, actorName = by): Field[] {
  return [
    ["Reason", reason, "ib-address"],
    ["Voided by", actorName],
    ["Voided on", formatDay(at)],
  ];
}

interface InvoiceDetailProps {
  invoice: InvoiceDetailData;
  /** Looked up by the page that composes the customer and invoice domains. */
  customerName: string;
  /** Who voided it, in words the user knows; the stored id is shown without it. */
  voidedByName?: string;
  /** Outstanding issuance errors; omitted when there are none or the invoice is not a draft. */
  issues?: IssuanceIssues;
  /** Reverses one recorded payment of this invoice, composed by the route. */
  reversePayment: ReversePaymentAction;
  /** The issue step, composed by the route; shown above what blocks issuing. */
  issueStep?: ReactNode;
  /** Further actions on this invoice, composed by the route; shown after the totals. */
  children?: ReactNode;
}

/** Presentational, read-only view of one invoice; it holds no rules. */
export function InvoiceDetail({ invoice, customerName, voidedByName, issues, reversePayment, issueStep, children }: Readonly<InvoiceDetailProps>) {
  return (
    <div className="ib-invoice-detail">
      <div className="ib-section-head">
        <h1>{invoice.number ? `Invoice ${invoice.number}` : "Invoice"}</h1>
        {invoice.draft ? <GlassButton href={`/invoices/${invoice.id}/edit`}>Edit invoice</GlassButton> : null}
      </div>
      <p>
        <StatusBadges status={invoice.status} paymentStatus={invoice.paymentStatus} />
      </p>
      {invoice.voided ? <Details id="void-details" title="Voided" fields={voidFields(invoice.voided, voidedByName)} /> : null}
      {issueStep}
      {issues ? <Outstanding issues={issues} /> : null}
      <Details id="billing-details" title="Billing details" fields={billingFields(invoice, customerName)} />
      <Details id="invoice-dates" title="Dates" fields={dateFields(invoice)} />
      <section aria-labelledby="line-items">
        <h2 id="line-items">Line items</h2>
        <LineTable lineItems={invoice.lineItems} currency={invoice.currency} />
        <TotalsSummary totals={invoice.totals} currency={invoice.currency} />
      </section>
      {invoice.paymentHistory ? (
        <PaymentHistorySection history={invoice.paymentHistory} currency={invoice.currency} reversePayment={reversePayment} />
      ) : null}
      {children}
    </div>
  );
}
