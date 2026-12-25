/** A file sent with the message; `content` is base64. */
export interface EmailAttachment {
  filename: string;
  contentType: string;
  content: string;
}

export interface EmailMessage {
  to: readonly string[];
  cc: readonly string[];
  subject: string;
  text: string;
  attachments?: readonly EmailAttachment[];
  /** Lets a provider that supports it send a repeated message once. */
  idempotencyKey?: string;
}

/**
 * Why a message was not reported as sent. `definite` means the provider cannot have accepted it, so
 * sending it again cannot deliver it twice. The message is fixed text, safe to store and show.
 */
export class NotificationError extends Error {
  constructor(
    message: string,
    readonly definite: boolean,
  ) {
    super(message);
    this.name = "NotificationError";
  }
}

/** A client error refuses the message, except a timeout or a conflict, which do not settle it. */
function refuses(status: number): boolean {
  return status >= 400 && status < 500 && status !== 408 && status !== 409;
}

/** The port every sender depends on; adapters decide how a message leaves the system. */
export interface Notifier {
  send(message: EmailMessage): Promise<void>;
}

export type NotificationEnv = Readonly<Record<string, string | undefined>>;

const RESEND_URL = "https://api.resend.com/emails";

/**
 * A rejected `fetch` carries the runtime's network text, which can include configured values, so it
 * is replaced, not attached as `cause`, with a message that says which service could not be reached.
 */
async function reach(fetchImpl: typeof fetch, url: string, init: RequestInit, unreachable: string): Promise<Response> {
  try {
    return await fetchImpl(url, init);
  } catch {
    throw new NotificationError(unreachable, false);
  }
}

/** Production adapter: Resend's HTTP API. The key is only ever sent in the Authorization header. */
export function createResendNotifier(
  apiKey: string,
  from: string,
  fetchImpl: typeof fetch = fetch,
): Notifier {
  return {
    async send(message) {
      const response = await reach(fetchImpl, RESEND_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          ...(message.idempotencyKey && { "Idempotency-Key": message.idempotencyKey }),
        },
        body: JSON.stringify({
          from,
          to: message.to,
          cc: message.cc,
          subject: message.subject,
          text: message.text,
          ...(message.attachments && {
            attachments: message.attachments.map((file) => ({
              filename: file.filename,
              content: file.content,
              content_type: file.contentType,
            })),
          }),
        }),
      }, "The email provider could not be reached");
      if (!response.ok) {
        // The response body is not echoed: it is provider text, not ours to surface.
        throw new NotificationError(`The email provider rejected the message (HTTP ${response.status})`, refuses(response.status));
      }
    },
  };
}

const DEFAULT_MAILPIT_URL = "http://localhost:8025";
const DEFAULT_MAILPIT_FROM = "invoices@invoice-builder.test";

/** Strips trailing slashes in one linear pass; a `/\/+$/` regex backtracks quadratically on a long run of slashes. */
function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value[end - 1] === "/") {
    end -= 1;
  }
  return value.slice(0, end);
}

/**
 * Local development adapter: Mailpit's HTTP send API, so mail is caught locally and never
 * delivered. Needs no SMTP client.
 */
export function createMailpitNotifier(
  baseUrl: string = DEFAULT_MAILPIT_URL,
  from: string = DEFAULT_MAILPIT_FROM,
  fetchImpl: typeof fetch = fetch,
): Notifier {
  return {
    async send(message) {
      const response = await reach(fetchImpl, `${trimTrailingSlashes(baseUrl)}/api/v1/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          From: { Email: from },
          To: message.to.map((Email) => ({ Email })),
          Cc: message.cc.map((Email) => ({ Email })),
          Subject: message.subject,
          Text: message.text,
          Attachments: (message.attachments ?? []).map((file) => ({
            Filename: file.filename,
            ContentType: file.contentType,
            Content: file.content,
          })),
        }),
      }, "The local mail server could not be reached. Check that Mailpit is running and that MAILPIT_URL is correct");
      if (!response.ok) {
        throw new NotificationError(`The local mail server rejected the message (HTTP ${response.status})`, refuses(response.status));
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
      sent.push({
        ...message,
        to: [...message.to],
        cc: [...message.cc],
        ...(message.attachments && { attachments: message.attachments.map((file) => ({ ...file })) }),
      });
    },
  };
}

type Holder = Record<symbol, (Notifier & { sent?: readonly EmailMessage[] }) | undefined>;
const RECORDER = Symbol.for("invoice-builder.notification.recorder");

/** The messages the recording adapter has taken in this process, oldest first. */
export function recordedMessages(): readonly EmailMessage[] {
  return (globalThis as unknown as Holder)[RECORDER]?.sent ?? [];
}

/** `name@domain`, alone or as `Display name <name@domain>`. */
const SENDER = /^(?:[^\s<>@]+@[^\s<>@]+|[^<>]*<[^\s<>@]+@[^\s<>@]+>)$/;

/** Mail servers refuse a malformed sender with a bare HTTP 400, so name the setting to fix instead. */
function requireValidSender(from: string): string {
  if (!SENDER.test(from.trim())) {
    throw new NotificationError("Email sending is not configured: NOTIFICATION_FROM must be an email address", true);
  }
  return from;
}

/**
 * Picks the adapter from `NOTIFICATION_TRANSPORT`. `recording` selects the recording adapter and
 * `mailpit` posts to Mailpit at `MAILPIT_URL` (default http://localhost:8025) with
 * `NOTIFICATION_FROM` as sender when set. `resend`, unset or empty selects the production adapter,
 * which needs `NOTIFICATION_RESEND_API_KEY` and `NOTIFICATION_FROM`; a missing one fails with a
 * message that names the variable only. So does a `NOTIFICATION_FROM` that is not an email address,
 * and any other transport, which selects no adapter.
 */
export function createNotifier(env: NotificationEnv = process.env): Notifier {
  if (env.NOTIFICATION_TRANSPORT === "recording") {
    const holder = globalThis as unknown as Holder;
    holder[RECORDER] ??= createRecordingNotifier();
    return holder[RECORDER];
  }
  if (env.NOTIFICATION_TRANSPORT === "mailpit") {
    const from = env.NOTIFICATION_FROM ? requireValidSender(env.NOTIFICATION_FROM) : undefined;
    return createMailpitNotifier(env.MAILPIT_URL || undefined, from);
  }
  if (env.NOTIFICATION_TRANSPORT && env.NOTIFICATION_TRANSPORT !== "resend") {
    throw new NotificationError("Email sending is not configured: NOTIFICATION_TRANSPORT must be recording, mailpit or resend", true);
  }
  for (const name of ["NOTIFICATION_RESEND_API_KEY", "NOTIFICATION_FROM"]) {
    if (!env[name]) {
      throw new NotificationError(`Email sending is not configured: missing environment variable ${name}`, true);
    }
  }
  return createResendNotifier(env.NOTIFICATION_RESEND_API_KEY as string, requireValidSender(env.NOTIFICATION_FROM as string));
}
