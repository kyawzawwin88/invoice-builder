import type { InAppNotifications } from "@invoice-builder/nextjs-notification/in-app";
import type { PaymentProvider } from "./provider";
import type { PaymentErrorKey } from "./messages/errors";
import type { PaymentsStore } from "./store";
import type { SetupErrors, SetupFields } from "./validation";

/** Whether the customer belongs to the owner; the composition layer supplies it. */
export type OwnsCustomer = (ownerId: string, customerId: string) => Promise<boolean>;

export interface AutopayStatus {
  /** A payment method is saved. */
  hasMethod: boolean;
  /** Recurring invoices are charged automatically. */
  enabled: boolean;
  consentedAt?: Date;
  /** The newest failed-charge notices for this customer. */
  notices: string[];
}

export type EnableResult =
  | { ok: true }
  | { ok: false; errors: SetupErrors }
  | { ok: false; notFound: true };

export type SetupResult =
  | { ok: true; setupToken: string }
  | { ok: false; error: PaymentErrorKey }
  | { ok: false; notFound: true };

/** One invoice for one billing period; together they name the charge. */
export interface InvoiceCharge {
  customerId: string;
  invoiceId: string;
  /** The billing period the charge covers, such as `2026-03`. */
  period: string;
  amountMinor: number;
  currency: string;
}

export type ChargeResult =
  | { status: "skipped"; reason: "autopay-off" }
  | { status: "pending" }
  | { status: "succeeded"; chargeRef: string; duplicate: boolean }
  | { status: "failed"; reason: string; duplicate: boolean };

/** A one-off payment of one invoice by the customer, with the provider token from its hosted fields. */
export interface InvoicePayment {
  customerId: string;
  invoiceId: string;
  amountMinor: number;
  currency: string;
  setupToken: string;
}

/** A charge that was attempted (or is still pending), as opposed to skipped. */
export type Charged = Exclude<ChargeResult, { status: "skipped" }>;

export type PayResult =
  | Charged
  | { status: "notFound" }
  | { status: "rejected"; error: PaymentErrorKey };

export interface PaymentsService {
  status(ownerId: string, customerId: string): Promise<AutopayStatus>;
  /** Asks the provider to start a payment method setup for a customer the owner has; returns its token. */
  beginSetup(ownerId: string, customerId: string): Promise<SetupResult>;
  /**
   * Saves the provider's reference to the payment method with the user's consent, and turns autopay on.
   * `consentText` is the wording the user was shown.
   */
  enable(ownerId: string, customerId: string, raw: SetupFields, consentText?: string): Promise<EnableResult>;
  /** Turns autopay on again with the saved method and its consent; false when the owner has none for the customer. */
  resume(ownerId: string, customerId: string): Promise<boolean>;
  /** Turns autopay off; false when the owner has no saved method for the customer. */
  disable(ownerId: string, customerId: string): Promise<boolean>;
  /**
   * Charges one invoice for one period when autopay is on, at most once: the key `invoiceId:period`
   * is claimed in the database before the provider is called and is the provider's idempotency key.
   */
  charge(ownerId: string, request: InvoiceCharge): Promise<ChargeResult>;
  /**
   * Charges one invoice once for the customer who owes it, using a provider token, whether or not
   * autopay is on. The method is not saved and autopay is untouched. The key `invoiceId:portal:token`
   * is claimed before the provider is called, so a replayed token never charges twice.
   */
  payInvoice(ownerId: string, request: InvoicePayment): Promise<PayResult>;
}

export interface PaymentsDeps {
  store: PaymentsStore;
  provider: PaymentProvider;
  notices: InAppNotifications;
  ownsCustomer: OwnsCustomer;
  now?: () => Date;
}

/** The dependencies with every default filled in. */
export type ResolvedPaymentsDeps = Required<PaymentsDeps>;
