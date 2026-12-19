import type { ReactNode } from "react";
import type { FieldValues } from "./validation";

interface CustomerDetailProps {
  id: string;
  customer: FieldValues;
  archived: boolean;
  /** Set when a delete was refused because the customer has invoices. */
  deleteRefused?: boolean;
  archiveAction: () => Promise<void>;
  unarchiveAction: () => Promise<void>;
  /** Omitted when the customer has invoices, so no delete control is offered. */
  deleteAction?: () => Promise<void>;
  /** Rendered below the details; the route supplies the invoices so the domains stay independent. */
  children?: ReactNode;
}

/** Presentational customer detail: the saved fields and a link to edit them. */
export function CustomerDetail({
  id,
  customer,
  archived,
  deleteRefused,
  archiveAction,
  unarchiveAction,
  deleteAction,
  children,
}: Readonly<CustomerDetailProps>) {
  const address = [
    customer.line1,
    customer.line2,
    [customer.city, customer.region, customer.postalCode].filter(Boolean).join(" "),
    customer.country,
  ].filter(Boolean);
  return (
    <>
      <h1>{customer.name}</h1>
      <p>Status: {archived ? "Archived" : "Active"}</p>
      {deleteRefused ? (
        <p role="alert">
          This customer has invoices and cannot be deleted. Archive the customer instead.
        </p>
      ) : null}
      <p>
        <a href={`/customers/${id}/edit`}>Edit</a>
      </p>
      <div>
        {archived ? (
          <form action={unarchiveAction}>
            <button type="submit" aria-label="Unarchive customer">
              Unarchive
            </button>
          </form>
        ) : (
          <form action={archiveAction}>
            <button type="submit" aria-label="Archive customer">
              Archive
            </button>
          </form>
        )}
        {deleteAction ? (
          <form action={deleteAction}>
            <button type="submit" aria-label="Delete customer">
              Delete
            </button>
          </form>
        ) : null}
      </div>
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
        <div>
          <dt>Default currency</dt>
          <dd>{customer.defaultCurrency}</dd>
        </div>
        <div>
          <dt>Default payment terms</dt>
          <dd>{customer.defaultPaymentTerms} days</dd>
        </div>
      </dl>
      {children}
    </>
  );
}
