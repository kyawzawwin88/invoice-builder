import { createHash } from "node:crypto";

/** What the provider hands back for a saved payment method: opaque references, never card data. */
export interface SavedMethod {
  customerRef: string;
  methodRef: string;
}

export interface ChargeRequest {
  /** The same key with the same inputs always yields the same outcome, so a retry cannot charge twice. */
  idempotencyKey: string;
  customerRef: string;
  methodRef: string;
  amountMinor: number;
  currency: string;
}

export type ChargeOutcome = { ok: true; chargeRef: string } | { ok: false; reason: string };

/**
 * The port every payment flow depends on. The card is collected by the provider's own hosted
 * fields, which yield `setupToken`; this system only ever sees that token and the references.
 */
export interface PaymentProvider {
  /** Starts a payment method setup for one customer and returns the single-use token the provider issues. */
  createSetupToken(input: { customerKey: string }): Promise<{ setupToken: string }>;
  savePaymentMethod(input: { setupToken: string; customerKey: string }): Promise<SavedMethod>;
  charge(request: ChargeRequest): Promise<ChargeOutcome>;
}

export type PaymentEnv = Readonly<Record<string, string | undefined>>;

/** A provider-issued token: a prefix and a short identifier. A card number never matches. */
export const SETUP_TOKEN = /^tok_\w{1,64}$/;

/** A token the local provider answers with a declined charge, so the failure path can be driven. */
export const DECLINE_TOKEN = "tok_decline";

/** Setup tokens whose saved method has a fixed reference instead of a derived one. */
const TEST_METHOD_REFS = new Map([[DECLINE_TOKEN, "pm_local_decline"]]);

const digest = (value: string) => createHash("sha256").update(value).digest("hex").slice(0, 16);

/**
 * Deterministic provider for development and tests: no network, no secrets, no real charge.
 * `tok_decline` saves a method whose charges are declined; any other `tok_*` token succeeds.
 */
export function createLocalPaymentProvider(): PaymentProvider & { readonly charged: readonly ChargeRequest[] } {
  // Only a record of the distinct charges made, for tests to read. The outcome below never
  // depends on it, so a restarted process answers a replayed key exactly as the first one did.
  const chargedKeys = new Set<string>();
  const charged: ChargeRequest[] = [];
  return {
    charged,
    async createSetupToken({ customerKey }) {
      return { setupToken: `tok_local_${digest(customerKey)}` };
    },
    async savePaymentMethod({ setupToken, customerKey }) {
      if (!SETUP_TOKEN.test(setupToken)) {
        throw new Error("The payment provider rejected the payment method");
      }
      return {
        customerRef: `cus_local_${digest(customerKey)}`,
        methodRef: TEST_METHOD_REFS.get(setupToken) ?? `pm_local_${digest(setupToken)}`,
      };
    },
    async charge(request) {
      if (!chargedKeys.has(request.idempotencyKey)) {
        chargedKeys.add(request.idempotencyKey);
        charged.push({ ...request });
      }
      return request.methodRef === "pm_local_decline"
        ? { ok: false, reason: "card_declined" }
        : { ok: true, chargeRef: `ch_local_${digest(request.idempotencyKey)}` };
    },
  };
}

type Holder = Record<symbol, ReturnType<typeof createLocalPaymentProvider> | undefined>;
const LOCAL = Symbol.for("invoice-builder.payments.local-provider");

/** The local provider's charges in this process, oldest first. */
export function localCharges(): readonly ChargeRequest[] {
  return (globalThis as unknown as Holder)[LOCAL]?.charged ?? [];
}

/**
 * Picks the provider from the environment. Only the local provider ships: `PAYMENT_PROVIDER`
 * unset or `local` selects it, and any other value fails naming the variable, not a value.
 */
export function createPaymentProvider(env: PaymentEnv = process.env): PaymentProvider {
  if (env.PAYMENT_PROVIDER && env.PAYMENT_PROVIDER !== "local") {
    throw new Error("Unsupported payment provider: check the PAYMENT_PROVIDER environment variable");
  }
  const holder = globalThis as unknown as Holder;
  holder[LOCAL] ??= createLocalPaymentProvider();
  return holder[LOCAL];
}
