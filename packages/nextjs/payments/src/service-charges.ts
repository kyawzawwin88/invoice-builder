import { executeCharge } from "./charge-execution";
import { SETUP_TOKEN } from "./provider";
import type { PaymentsService, ResolvedPaymentsDeps } from "./service-types";

function assertAmount(amountMinor: number): void {
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
    throw new RangeError("A charge needs a positive whole amount in minor units");
  }
}

/** The two ways money is taken: an autopay charge, and a one-off payment from the portal. */
export function createChargeMethods(deps: ResolvedPaymentsDeps): Pick<PaymentsService, "charge" | "payInvoice"> {
  const { store, provider, ownsCustomer } = deps;
  return {
    async charge(ownerId, request) {
      assertAmount(request.amountMinor);
      const setting = await store.findSetting(ownerId, request.customerId);
      if (!setting?.autopay) {
        return { status: "skipped", reason: "autopay-off" };
      }
      return executeCharge(
        deps,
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
      return executeCharge(
        deps,
        ownerId,
        { ...request, period: "portal" },
        `${request.invoiceId}:portal:${setupToken}`,
        saved,
        (reason) => `A payment of invoice ${request.invoiceId} from the client portal failed (${reason}).`,
      );
    },
  };
}
