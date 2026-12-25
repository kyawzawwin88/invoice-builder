import { GlassButton } from "@invoice-builder/nextjs-app-shell";
import { formatDay, formatMoney, OPEN_STATUSES, openInvoicesOf, totalsOf, type InvoiceRow, type Money } from "./status";
import { StatusBadges } from "./status-badges";
import { translator, type Language, type Locale } from "@invoice-builder/nextjs-app-shell/i18n";
import { CUSTOMER_INVOICES_MESSAGES } from "./messages/customer";
import { ENGLISH } from "./error-text";

interface CustomerInvoicesProps {
  invoices: readonly InvoiceRow[];
  /** The customer's default currency, listed first and used to show 0 when nothing is owed. */
  currency: string;
  /** When a statement was last emailed to the customer; null when never. */
  lastStatementAt: Date | null;
  /** The new-invoice form with this customer filled in; absent when the customer cannot be invoiced. */
  newInvoiceHref?: string;
  locale?: Locale;
}

/** One value per currency; currencies are never added together. */
function Amounts({ totals }: Readonly<{ totals: readonly Money[] }>) {
  return totals.map(({ currency, amount }) => <dd key={currency}>{formatMoney(amount, currency)}</dd>);
}

function Summary({ invoices, currency, lastStatementAt, locale }: Readonly<Omit<CustomerInvoicesProps, "newInvoiceHref" | "locale"> & { locale: Locale }>) {
  const t = translator(CUSTOMER_INVOICES_MESSAGES, locale);
  const totals = totalsOf(invoices, currency);
  const open = openInvoicesOf(invoices);
  const overdue = open.filter((invoice) => invoice.status === "overdue").length;
  return (
    <dl className="ib-totals ib-totals--strip">
      <div>
        <dt>{t("outstanding")}</dt>
        <Amounts totals={totals.outstanding} />
      </div>
      <div className={overdue > 0 ? "ib-total--critical" : undefined}>
        <dt>{overdue > 0 ? t("overdueCount", { count: overdue }) : t("overdue")}</dt>
        <Amounts totals={totals.overdue} />
      </div>
      <div>
        <dt>{t("open")}</dt>
        <dd>{open.length}</dd>
      </div>
      <div>
        <dt>{t("lastStatement")}</dt>
        <dd>{lastStatementAt ? formatDay(lastStatementAt, locale.language) : t("never")}</dd>
      </div>
    </dl>
  );
}

const dayOrDash = (language: Language, date?: Date) => (date ? formatDay(date, language) : "–");

const openBalanceOrDash = ({ status, balance, currency }: InvoiceRow) =>
  OPEN_STATUSES.includes(status) ? formatMoney(balance, currency) : "–";

function InvoiceTable({ invoices, locale }: Readonly<Pick<CustomerInvoicesProps, "invoices"> & { locale: Locale }>) {
  const t = translator(CUSTOMER_INVOICES_MESSAGES, locale);
  return (
    <div className="ib-list-table">
      <div className="ib-list-table__body">
        <table className="ib-table">
          <caption className="ib-visually-hidden">{t("caption")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("created")}</th>
              <th scope="col">{t("issueDate")}</th>
              <th scope="col">{t("dueDate")}</th>
              <th scope="col">{t("status")}</th>
              <th scope="col" className="ib-num">
                {t("total")}
              </th>
              <th scope="col" className="ib-num">
                {t("balance")}
              </th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((invoice) => (
              <tr key={invoice.id} className="ib-row-link">
                <th scope="row">
                  <a href={`/invoices/${invoice.id}`}>{formatDay(invoice.createdAt, locale.language)}</a>
                </th>
                <td data-label={t("issueDate")}>{dayOrDash(locale.language, invoice.issuedAt)}</td>
                <td data-label={t("dueDate")}>{dayOrDash(locale.language, invoice.dueDate)}</td>
                <td data-label={t("status")}>
                  <StatusBadges
                    status={invoice.status}
                    paymentStatus={invoice.paymentStatus}
                    daysOverdue={invoice.daysOverdue}
                    locale={locale}
                  />
                </td>
                <td data-label={t("total")} className="ib-num">
                  {formatMoney(invoice.total, invoice.currency)}
                </td>
                <td data-label={t("balance")} className="ib-num">
                  {openBalanceOrDash(invoice)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Presentational: what the customer owes, then their invoices (newest first as given). A row opens its invoice. */
export function CustomerInvoices({ newInvoiceHref, locale = ENGLISH, ...props }: Readonly<CustomerInvoicesProps>) {
  const t = translator(CUSTOMER_INVOICES_MESSAGES, locale);
  const empty = props.invoices.length === 0;
  return (
    <section aria-labelledby="customer-invoices">
      <div className="ib-section-head">
        <h2 id="customer-invoices">{t("title")}</h2>
        {newInvoiceHref && !empty ? (
          <GlassButton href={newInvoiceHref} variant="accent">
            {t("newInvoice")}
          </GlassButton>
        ) : null}
      </div>
      <Summary {...props} locale={locale} />
      {empty ? (
        <div className="ib-empty">
          <p>{t("empty")}</p>
          {newInvoiceHref ? (
            <GlassButton href={newInvoiceHref} variant="accent">
              {t("createFirst")}
            </GlassButton>
          ) : null}
        </div>
      ) : (
        <InvoiceTable invoices={props.invoices} locale={locale} />
      )}
    </section>
  );
}
