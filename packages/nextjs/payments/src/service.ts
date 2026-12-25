import type { InAppNotifications } from "@invoice-builder/nextjs-notification/in-app";
import { SETUP_TOKEN, type PaymentProvider } from "./provider";
import type { PaymentErrorKey } from "./messages/errors";
import type { PaymentsStore } from "./store";
import { CONSENT_TEXT, validateSetup, type SetupErrors, type SetupFields } from "./validation";

/** Whether the customer belongs to the owner; the composition layer supplies it. */
export type OwnsCustomer = (ownerId: string, customerId: string) => Promise<boolean>;

/** Fail-closed port: no customer is owned until a real check is wired in. */
export const ownsNoCustomer: OwnsCustomer = async () => false;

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

function assertAmount(amountMinor: number): void {
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
    throw new RangeError("A charge needs a positive whole amount in minor units");
  }
}

export function createPaymentsService({
  store,
  provider,
  notices,
  ownsCustomer,
  now = () => new Date(),
}: PaymentsDeps): PaymentsService {
  /**
   * Claims `chargeKey`, charges once and settles it. A retry sends the inputs stored when the charge
   * was claimed, never the current ones, so one key always means one provider request.
   */
  async function execute(
    ownerId: string,
    request: InvoiceCharge,
    chargeKey: string,
    refs: { customerRef: string; methodRef: string },
    failedNotice: (reason: string) => string,
  ): Promise<Charged> {
    const began = await store.beginCharge({
      ownerId,
      customerId: request.customerId,
      chargeKey,
      customerRef: refs.customerRef,
      methodRef: refs.methodRef,
      amountMinor: request.amountMinor,
      currency: request.currency,
      status: "pending",
      createdAt: now(),
    });
    const previous = began.claimed ? undefined : began.existing;
    if (previous?.status === "succeeded") {
      return { status: "succeeded", chargeRef: previous.chargeRef as string, duplicate: true };
    }
    if (previous?.status === "failed") {
      return { status: "failed", reason: previous.reason as string, duplicate: true };
    }
    let outcome;
    try {
      outcome = await provider.charge({
        idempotencyKey: chargeKey,
        customerRef: (previous ?? refs).customerRef,
        methodRef: (previous ?? refs).methodRef,
        amountMinor: (previous ?? request).amountMinor,
        currency: (previous ?? request).currency,
      });
    } catch {
      return { status: "pending" };
    }
    if (outcome.ok) {
      await store.settleCharge(ownerId, chargeKey, { status: "succeeded", chargeRef: outcome.chargeRef }, now());
      return { status: "succeeded", chargeRef: outcome.chargeRef, duplicate: previous !== undefined };
    }
    // The notice is idempotent on the key, so it is written before settling: a crash in between
    // replays the same failed outcome and does not notify twice.
    await notices.add(ownerId, `charge-failed:${chargeKey}`, request.customerId, failedNotice(outcome.reason));
    await store.settleCharge(ownerId, chargeKey, { status: "failed", reason: outcome.reason }, now());
    return { status: "failed", reason: outcome.reason, duplicate: previous !== undefined };
  }

  return {
    async status(ownerId, customerId) {
      const [setting, found] = await Promise.all([
        store.findSetting(ownerId, customerId),
        notices.listForSubject(ownerId, customerId),
      ]);
      return {
        hasMethod: setting !== null,
        enabled: setting?.autopay === true,
        ...(setting && { consentedAt: setting.consent.at }),
        notices: found.map((notice) => notice.message),
      };
    },

    async beginSetup(ownerId, customerId) {
      if (!(await ownsCustomer(ownerId, customerId))) {
        return { ok: false, notFound: true };
      }
      try {
        const { setupToken } = await provider.createSetupToken({ customerKey: `${ownerId}:${customerId}` });
        return { ok: true, setupToken };
      } catch {
        return { ok: false, error: "providerStart" };
      }
    },

    async enable(ownerId, customerId, raw, consentText = CONSENT_TEXT) {
      const checked = validateSetup(raw);
      if (!checked.ok) {
        return checked;
      }
      if (!(await ownsCustomer(ownerId, customerId))) {
        return { ok: false, notFound: true };
      }
      let saved;
      try {
        saved = await provider.savePaymentMethod({
          setupToken: checked.setupToken,
          customerKey: `${ownerId}:${customerId}`,
        });
      } catch {
        // The provider's own message is not echoed: it is provider text, not ours to surface.
        return {
          ok: false,
          errors: { setupToken: "providerSave" },
        };
      }
      const at = now();
      await store.saveSetting({
        ownerId,
        customerId,
        ...saved,
        autopay: true,
        consent: { by: ownerId, at, text: consentText },
        updatedAt: at,
      });
      return { ok: true };
    },

    resume: (ownerId, customerId) => store.setAutopay(ownerId, customerId, true, now()),

    disable: (ownerId, customerId) => store.setAutopay(ownerId, customerId, false, now()),

    async charge(ownerId, request) {
      assertAmount(request.amountMinor);
      const setting = await store.findSetting(ownerId, request.customerId);
      if (!setting?.autopay) {
        return { status: "skipped", reason: "autopay-off" };
      }
      return execute(
        ownerId,
        request,
        `${request.invoiceId}:${request.period}`,
        setting,
        (reason) =>
          `Autopay could not charge invoice ${request.invoiceId} for ${request.period} (${reason}). Autopay stays on; turn it off or save a new payment method.`,
      );
    },

    async payInvoice(ownerId, request) {
      assertAmount(request.amountMinor);
      if (!(await ownsCustomer(ownerId, request.customerId))) {
        return { status: "notFound" };
      }
      const setupToken = request.setupToken.trim();
      if (!SETUP_TOKEN.test(setupToken)) {
        return { status: "rejected", error: "setupTokenMissing" };
      }
      let saved;
      try {
        saved = await provider.savePaymentMethod({ setupToken, customerKey: `${ownerId}:${request.customerId}` });
      } catch {
        return { status: "rejected", error: "providerUse" };
      }
      return execute(
        ownerId,
        { ...request, period: "portal" },
        `${request.invoiceId}:portal:${setupToken}`,
        saved,
        (reason) => `A payment of invoice ${request.invoiceId} from the client portal failed (${reason}).`,
      );
    },
  };
}
