import type { DeliveryRecipients, Transmission, Transmit } from "@invoice-builder/nextjs-invoice";
import { formatMoney } from "@invoice-builder/nextjs-invoice/status";
import { NotificationError } from "@invoice-builder/nextjs-notification";

const NOT_SENT = "The email could not be sent";

/** An amount for an email's plain text: the currency code and ordinary spaces. */
export function plainMoney(amount: number, currency: string): string {
  return formatMoney(amount, currency, "code").replace(/\u00a0/g, " ");
}

/** Turns a notifier call into a delivery's outcome; only the notifier's fixed texts are kept. */
export function transmitting(send: (recipients: DeliveryRecipients, idempotencyKey: string) => Promise<void>): Transmit {
  return async (recipients, idempotencyKey): Promise<Transmission> => {
    try {
      await send(recipients, idempotencyKey);
      return { outcome: "sent" };
    } catch (error) {
      return error instanceof NotificationError
        ? { outcome: error.definite ? "failed" : "unconfirmed", message: error.message }
        : { outcome: "unconfirmed", message: NOT_SENT };
    }
  };
}
