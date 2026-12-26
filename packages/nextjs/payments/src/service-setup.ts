import type { PaymentsService, ResolvedPaymentsDeps } from "./service-types";
import { CONSENT_TEXT, validateSetup } from "./validation";

/** Saving a payment method for a customer the owner has: starting the setup, then turning autopay on. */
export function createSetupMethods({
  store,
  provider,
  ownsCustomer,
  now,
}: ResolvedPaymentsDeps): Pick<PaymentsService, "beginSetup" | "enable"> {
  return {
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
  };
}
