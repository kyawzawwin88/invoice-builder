export interface EmailMessage {
  to: readonly string[];
  cc: readonly string[];
  subject: string;
  text: string;
}

/** The port every sender depends on; adapters decide how a message leaves the system. */
export interface Notifier {
  send(message: EmailMessage): Promise<void>;
}

export type NotificationEnv = Readonly<Record<string, string | undefined>>;

const RESEND_URL = "https://api.resend.com/emails";

/** Production adapter: Resend's HTTP API. The key is only ever sent in the Authorization header. */
export function createResendNotifier(
  apiKey: string,
  from: string,
  fetchImpl: typeof fetch = fetch,
): Notifier {
  return {
    async send(message) {
      const response = await fetchImpl(RESEND_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to: message.to,
          cc: message.cc,
          subject: message.subject,
          text: message.text,
        }),
      });
      if (!response.ok) {
        // The response body is not echoed: it is provider text, not ours to surface.
        throw new Error(`The email provider rejected the message (HTTP ${response.status})`);
      }
    },
  };
}

/** Deterministic adapter for development and tests: it records messages instead of sending them. */
export function createRecordingNotifier(): Notifier & { readonly sent: readonly EmailMessage[] } {
  const sent: EmailMessage[] = [];
  return {
    sent,
    async send(message) {
      sent.push({ ...message, to: [...message.to], cc: [...message.cc] });
    },
  };
}

type Holder = Record<symbol, (Notifier & { sent?: readonly EmailMessage[] }) | undefined>;
const RECORDER = Symbol.for("invoice-builder.notification.recorder");

/** The messages the recording adapter has taken in this process, oldest first. */
export function recordedMessages(): readonly EmailMessage[] {
  return (globalThis as unknown as Holder)[RECORDER]?.sent ?? [];
}

/**
 * Picks the adapter from the environment. `NOTIFICATION_TRANSPORT=recording` selects the
 * recording adapter; otherwise the production adapter needs `NOTIFICATION_RESEND_API_KEY` and
 * `NOTIFICATION_FROM`, and a missing one fails with a message that names the variable only.
 */
export function createNotifier(env: NotificationEnv = process.env): Notifier {
  if (env.NOTIFICATION_TRANSPORT === "recording") {
    const holder = globalThis as unknown as Holder;
    return (holder[RECORDER] ??= createRecordingNotifier());
  }
  for (const name of ["NOTIFICATION_RESEND_API_KEY", "NOTIFICATION_FROM"]) {
    if (!env[name]) {
      throw new Error(`Email sending is not configured: missing environment variable ${name}`);
    }
  }
  return createResendNotifier(env.NOTIFICATION_RESEND_API_KEY as string, env.NOTIFICATION_FROM as string);
}
