import { createChargeMethods } from "./service-charges";
import { createSetupMethods } from "./service-setup";
import type { OwnsCustomer, PaymentsDeps, PaymentsService } from "./service-types";

export type {
  AutopayStatus,
  Charged,
  ChargeResult,
  EnableResult,
  InvoiceCharge,
  InvoicePayment,
  OwnsCustomer,
  PaymentsDeps,
  PaymentsService,
  PayResult,
  SetupResult,
} from "./service-types";

/** Fail-closed port: no customer is owned until a real check is wired in. */
export const ownsNoCustomer: OwnsCustomer = async () => false;

export function createPaymentsService({ now = () => new Date(), ...given }: PaymentsDeps): PaymentsService {
  const deps = { ...given, now };
  const { store, notices } = deps;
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

    ...createSetupMethods(deps),

    resume: (ownerId, customerId) => store.setAutopay(ownerId, customerId, true, now()),

    disable: (ownerId, customerId) => store.setAutopay(ownerId, customerId, false, now()),

    ...createChargeMethods(deps),
  };
}
