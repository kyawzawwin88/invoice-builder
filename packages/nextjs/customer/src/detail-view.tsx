import {
  ConfirmSubmitButton,
  GlassButton,
  GlassTabs,
  type GlassTabItem,
} from "@invoice-builder/nextjs-app-shell";
import { TaxIdCheckText, type TaxIdCheck } from "./tax-id-status";
import {
  LANGUAGE_LABELS,
  REMINDER_LABELS,
  type FieldValues,
} from "./validation";

interface CustomerDetailProps {
  id: string;
  customer: FieldValues;
  taxIdCheck: TaxIdCheck;
  archived: boolean;
  /** Set when an unarchive was refused because the plan's active customer limit was reached. */
  limitReached?: boolean;
  /** Set when a delete was refused because the customer has invoices. */
  deleteRefused?: boolean;
  archiveAction: () => Promise<void>;
  unarchiveAction: () => Promise<void>;
  /** Omitted when the customer has invoices, so no delete control is offered. */
  deleteAction?: () => Promise<void>;
  /** Tabs after Details; the route supplies their content so the domains stay independent. */
  tabs?: readonly GlassTabItem[];
  /** Id of the tab selected first; Details when absent. Later changes keep the open tab and its forms. */
  defaultTab?: string;
}

/** Saved codes were validated against these lists, so every lookup resolves. */
const LANGUAGE_NAMES: Record<string, string> = LANGUAGE_LABELS;
const REMINDER_NAMES: Record<string, string> = REMINDER_LABELS;

/** The invoice defaults saved on a customer. */
function InvoiceDefaultRows({ customer }: Readonly<{ customer: FieldValues }>) {
  return (
    <>
      <div>
        <dt>Default currency</dt>
        <dd>{customer.defaultCurrency}</dd>
      </div>
      <div>
        <dt>Default payment terms</dt>
        <dd>{customer.defaultPaymentTerms} days</dd>
      </div>
      {customer.defaultTaxRate ? (
        <div>
          <dt>Default tax rate</dt>
          <dd>{customer.defaultTaxRate}%</dd>
        </div>
      ) : null}
      {customer.defaultLanguage ? (
        <div>
          <dt>Default language</dt>
          <dd>{LANGUAGE_NAMES[customer.defaultLanguage]}</dd>
        </div>
      ) : null}
      {customer.defaultReminderSchedule ? (
        <div>
          <dt>Default reminder schedule</dt>
          <dd>{REMINDER_NAMES[customer.defaultReminderSchedule]}</dd>
        </div>
      ) : null}
    </>
  );
}

/** The saved fields of a customer. */
function DetailsList({
  customer,
  taxIdCheck,
}: Readonly<{ customer: FieldValues; taxIdCheck: TaxIdCheck }>) {
  const address = [
    customer.line1,
    customer.line2,
    [customer.city, customer.region, customer.postalCode]
      .filter(Boolean)
      .join(" "),
    customer.country,
  ].filter(Boolean);
  return (
    <dl className="ib-details">
      <div>
        <dt>Billing email</dt>
        <dd>{customer.billingEmail}</dd>
      </div>
      <div>
        <dt>Billing address</dt>
        <dd>
          <span className="ib-address">{address.join("\n")}</span>
        </dd>
      </div>
      {customer.taxId ? (
        <div>
          <dt>Tax ID</dt>
          <dd>{customer.taxId}</dd>
        </div>
      ) : null}
      {customer.taxId ? (
        <div>
          <dt>Tax ID validation</dt>
          <dd>
            <TaxIdCheckText check={taxIdCheck} />
          </dd>
        </div>
      ) : null}
      <InvoiceDefaultRows customer={customer} />
    </dl>
  );
}

/** Refusal notices shown after an unarchive or delete was declined. */
function Notices({
  limitReached,
  deleteRefused,
}: Readonly<Pick<CustomerDetailProps, "limitReached" | "deleteRefused">>) {
  return (
    <>
      {limitReached ? (
        <p role="alert">
          You have reached the active customer limit for your plan. Upgrade your
          plan to raise the limit, then unarchive this customer.
        </p>
      ) : null}
      {deleteRefused ? (
        <p role="alert">
          This customer has invoices and cannot be deleted. Archive the customer
          instead.
        </p>
      ) : null}
    </>
  );
}

/** Edit link plus the archive, unarchive and delete controls. */
function Actions({
  id,
  name,
  archived,
  archiveAction,
  unarchiveAction,
  deleteAction,
}: Readonly<
  Pick<
    CustomerDetailProps,
    "id" | "archived" | "archiveAction" | "unarchiveAction" | "deleteAction"
  > & { name: string }
>) {
  return (
    <div className="ib-detail-actions">
      <GlassButton href={`/customers/${id}/edit`}>Edit</GlassButton>
      {archived ? (
        <form action={unarchiveAction}>
          <GlassButton type="submit" variant="glass" aria-label="Unarchive customer">
            Unarchive
          </GlassButton>
        </form>
      ) : (
        <form action={archiveAction}>
          <GlassButton type="submit" variant="glass" aria-label="Archive customer">
            Archive
          </GlassButton>
        </form>
      )}
      {deleteAction ? (
        <form action={deleteAction}>
          <ConfirmSubmitButton
            variant="danger"
            aria-label="Delete customer"
            confirmation={{
              title: `Delete ${name}?`,
              description: "The customer is deleted for good.",
              confirmLabel: "Delete",
              tone: "danger",
            }}
          >
            Delete
          </ConfirmSubmitButton>
        </form>
      ) : null}
    </div>
  );
}

/** Presentational customer detail: the saved fields and a link to edit them. */
export function CustomerDetail({
  id,
  customer,
  taxIdCheck,
  archived,
  limitReached,
  deleteRefused,
  archiveAction,
  unarchiveAction,
  deleteAction,
  tabs = [],
  defaultTab,
}: Readonly<CustomerDetailProps>) {
  return (
    <>
      <h1>{customer.name}</h1>
      <p>Status: {archived ? "Archived" : "Active"}</p>
      <Notices limitReached={limitReached} deleteRefused={deleteRefused} />
      <Actions
        id={id}
        name={customer.name}
        archived={archived}
        archiveAction={archiveAction}
        unarchiveAction={unarchiveAction}
        deleteAction={deleteAction}
      />
      <GlassTabs
        label="Customer sections"
        defaultTab={defaultTab}
        items={[
          {
            id: "details",
            label: "Details",
            content: (
              <DetailsList customer={customer} taxIdCheck={taxIdCheck} />
            ),
          },
          ...tabs,
        ]}
      />
    </>
  );
}
