import type { ReactNode } from "react";
import { GlassButton } from "@invoice-builder/nextjs-app-shell";
import { translator, type Language, type Locale, type Translate } from "@invoice-builder/nextjs-app-shell/i18n";
import type { InvoiceDetailData } from "./detail";
import { issueMessages } from "./issuance-notices";
import type { StoredLineItem } from "./line-items";
import { PaymentHistorySection, type ReversePaymentAction } from "./payment-history";
import { DETAIL_MESSAGES } from "./messages/detail";
import { formatDay } from "./status";
import { StatusBadges } from "./status-badges";
import { computeTotals, formatMoney, formatUnitPrice } from "./totals";
import { TotalsSummary } from "./totals-summary";
import { issueTexts } from "./issue-texts";
import type { IssuanceIssues } from "./validation";

/** What the field builders need to write a label and a day. */
interface Words {
  t: Translate<(typeof DETAIL_MESSAGES)["en"]>;
  language: Language;
}

const dayOrDash = (language: Language, date?: Date) => (date ? formatDay(date, language) : "–");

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

function settlementFields({ currency, settlement }: InvoiceDetailData, { t, language }: Words): Field[] {
  if (!settlement) {
    return [];
  }
  return [
    [t("settlementCurrency"), settlement.currency],
    [t("exchangeRate"), `1 ${currency} = ${settlement.rate} ${settlement.currency}`],
    [t("rateDate"), formatDay(new Date(settlement.rateDate), language)],
  ];
}

function billingFields(invoice: InvoiceDetailData, customerName: string, words: Words): Field[] {
  const { t } = words;
  const number: Field[] = invoice.number ? [[t("number"), invoice.number]] : [];
  return [
    ...number,
    [t("sellerName"), invoice.sellerName ?? "–"],
    [t("sellerAddress"), invoice.sellerBillingAddress ?? "–", "ib-address"],
    [t("term"), customerName],
    [t("billingAddress"), invoice.billingAddress, "ib-address"],
    [t("currency"), invoice.currency],
    ...settlementFields(invoice, words),
    [t("paymentTerms"), t("days", { count: invoice.paymentTerms })],
    [t("taxRate"), invoice.taxRate === null ? "–" : `${invoice.taxRate}%`],
  ];
}

function dateFields({ createdAt, issuedAt, dueDate, paidAt }: InvoiceDetailData, { t, language }: Words): Field[] {
  return [
    [t("created"), formatDay(createdAt, language)],
    [t("issued"), dayOrDash(language, issuedAt)],
    [t("due"), dayOrDash(language, dueDate)],
    [t("paid"), dayOrDash(language, paidAt)],
  ];
}

function LineRow({ item, currency, locale }: Readonly<{ item: StoredLineItem; currency: string; locale: Required<Locale> }>) {
  const t = translator(DETAIL_MESSAGES, locale);
  return (
    <tr>
      <th scope="row">{item.description}</th>
      <td data-label={t("quantity")} className="ib-num">
        {item.quantity}
      </td>
      <td data-label={t("unitPrice")} className="ib-num">
        {formatUnitPrice(item.unitPrice, currency)}
      </td>
      <td data-label={t("amount")} className="ib-num">
        {formatMoney(computeTotals([item], currency, null).subtotal, currency)}
      </td>
    </tr>
  );
}

function LineTable({ lineItems, currency, locale }: Readonly<Pick<InvoiceDetailData, "lineItems" | "currency"> & { locale: Required<Locale> }>) {
  const t = translator(DETAIL_MESSAGES, locale);
  if (lineItems.length === 0) {
    return (
      <div className="ib-empty">
        <p>{t("noLines")}</p>
      </div>
    );
  }
  return (
    <div className="ib-list-table">
      <div className="ib-list-table__body">
        <table className="ib-table">
          <caption className="ib-visually-hidden">{t("lineItems")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("description")}</th>
              <th scope="col" className="ib-num">
                {t("quantity")}
              </th>
              <th scope="col" className="ib-num">
                {t("unitPrice")}
              </th>
              <th scope="col" className="ib-num">
                {t("amount")}
              </th>
            </tr>
          </thead>
          <tbody>
            {lineItems.map((item, index) => (
              <LineRow key={index} item={item} currency={currency} locale={locale} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** The totals, with their conversion beside them when the invoice has converted amounts. */
function Totals({ invoice, locale }: Readonly<{ invoice: InvoiceDetailData; locale: Required<Locale> }>) {
  const { totals, currency, settlement } = invoice;
  const original = <TotalsSummary totals={totals} currency={currency} locale={locale} />;
  if (!settlement?.totals) {
    return original;
  }
  return (
    <div className="ib-invoice-totals-pair">
      {original}
      <TotalsSummary totals={settlement.totals} currency={settlement.currency} locale={locale} converted />
    </div>
  );
}

/** Everything still stopping the draft from being issued. */
function Outstanding({ issues, locale }: Readonly<{ issues: IssuanceIssues; locale: Required<Locale> }>) {
  const t = translator(DETAIL_MESSAGES, locale);
  return (
    <section className="ib-card ib-panel" aria-labelledby="issuance-errors">
      <div className="ib-panel__head">
        <h2 id="issuance-errors">{t("beforeIssue")}</h2>
      </div>
      <ul>
        {issueMessages(issueTexts(issues, locale), (row, message) => t("lineError", { row, message })).map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
    </section>
  );
}

function voidFields(
  { reason, by, at }: NonNullable<InvoiceDetailData["voided"]>,
  { t, language }: Words,
  actorName = by,
): Field[] {
  return [
    [t("reason"), reason, "ib-address"],
    [t("voidedBy"), actorName],
    [t("voidedOn"), formatDay(at, language)],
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
  locale: Required<Locale>;
}

/** Presentational, read-only view of one invoice; it holds no rules. */
export function InvoiceDetail({ invoice, customerName, voidedByName, issues, reversePayment, issueStep, children, locale }: Readonly<InvoiceDetailProps>) {
  const words: Words = { t: translator(DETAIL_MESSAGES, locale), language: locale.language };
  const { t } = words;
  return (
    <div className="ib-invoice-detail">
      <div className="ib-section-head">
        <h1>{invoice.number ? t("titleNumbered", { number: invoice.number }) : t("title")}</h1>
        {invoice.draft ? <GlassButton href={`/invoices/${invoice.id}/edit`}>{t("edit")}</GlassButton> : null}
      </div>
      <p>
        <StatusBadges status={invoice.status} paymentStatus={invoice.paymentStatus} locale={locale} />
      </p>
      {invoice.voided ? <Details id="void-details" title={t("voided")} fields={voidFields(invoice.voided, words, voidedByName)} /> : null}
      {issueStep}
      {issues ? <Outstanding issues={issues} locale={locale} /> : null}
      <Details id="billing-details" title={t("billing")} fields={billingFields(invoice, customerName, words)} />
      <Details id="invoice-dates" title={t("dates")} fields={dateFields(invoice, words)} />
      <section aria-labelledby="line-items">
        <h2 id="line-items">{t("lineItems")}</h2>
        <LineTable lineItems={invoice.lineItems} currency={invoice.currency} locale={locale} />
        <Totals invoice={invoice} locale={locale} />
      </section>
      {invoice.paymentHistory ? (
        <PaymentHistorySection history={invoice.paymentHistory} currency={invoice.currency} reversePayment={reversePayment} />
      ) : null}
      {children}
    </div>
  );
}
