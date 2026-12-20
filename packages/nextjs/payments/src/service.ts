import type { InAppNotifications } from "@invoice-builder/nextjs-notification/in-app";
import type { PaymentProvider } from "./provider";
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
  | { ok: false; error: string }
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

export interface PaymentsService {
  status(ownerId: string, customerId: string): Promise<AutopayStatus>;
  /** Asks the provider to start a payment method setup for a customer the owner has; returns its token. */
  beginSetup(ownerId: string, customerId: string): Promise<SetupResult>;
  /** Saves the provider's reference to the payment method with the user's consent, and turns autopay on. */
  enable(ownerId: string, customerId: string, raw: SetupFields): Promise<EnableResult>;
  /** Turns autopay off; false when the owner has no saved method for the customer. */
  disable(ownerId: string, customerId: string): Promise<boolean>;
  /**
   * Charges one invoice for one period when autopay is on, at most once: the key `invoiceId:period`
   * is claimed in the database before the provider is called and is the provider's idempotency key.
   */
  charge(ownerId: string, request: InvoiceCharge): Promise<ChargeResult>;
}

export interface PaymentsDeps {
  store: PaymentsStore;
  provider: PaymentProvider;
  notices: InAppNotifications;
  ownsCustomer: OwnsCustomer;
  now?: () => Date;
}

export function createPaymentsService({
  store,
  provider,
  notices,
  ownsCustomer,
  now = () => new Date(),
}: PaymentsDeps): PaymentsService {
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
        return { ok: false, error: "The payment provider could not start a payment method setup" };
      }
    },

    async enable(ownerId, customerId, raw) {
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
          errors: { setupToken: "The payment provider could not save this payment method" },
        };
      }
      const at = now();
      await store.saveSetting({
        ownerId,
        customerId,
        ...saved,
        autopay: true,
        consent: { by: ownerId, at, text: CONSENT_TEXT },
        updatedAt: at,
      });
      return { ok: true };
    },

    disable: (ownerId, customerId) => store.setAutopay(ownerId, customerId, false, now()),

    async charge(ownerId, request) {
      if (!Number.isSafeInteger(request.amountMinor) || request.amountMinor <= 0) {
        throw new RangeError("A charge needs a positive whole amount in minor units");
      }
      const setting = await store.findSetting(ownerId, request.customerId);
      if (!setting?.autopay) {
        return { status: "skipped", reason: "autopay-off" };
      }
      const chargeKey = `${request.invoiceId}:${request.period}`;
      const began = await store.beginCharge({
        ownerId,
        customerId: request.customerId,
        chargeKey,
        customerRef: setting.customerRef,
        methodRef: setting.methodRef,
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

      // Claimed now, or left pending by a run that stopped. A retry sends the inputs stored when
      // the charge was claimed, never the current setting, so one key always means one request.
      let outcome;
      try {
        outcome = await provider.charge({
          idempotencyKey: chargeKey,
          customerRef: (previous ?? setting).customerRef,
          methodRef: (previous ?? setting).methodRef,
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
      await notices.add(
        ownerId,
        `charge-failed:${chargeKey}`,
        request.customerId,
        `Autopay could not charge invoice ${request.invoiceId} for ${request.period} (${outcome.reason}). Autopay stays on; turn it off or save a new payment method.`,
      );
      await store.settleCharge(ownerId, chargeKey, { status: "failed", reason: outcome.reason }, now());
      return { status: "failed", reason: outcome.reason, duplicate: previous !== undefined };
    },
  };
}
