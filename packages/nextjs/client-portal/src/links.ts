import { generateToken, hashToken } from "./token";
import { LINK_TTL_MS, linkStateOf, type LinkView, type PortalContext, type PortalSubject, type SendLinkResult } from "./types";

const NO_EMAIL = "Add an email address for this customer before sending a portal link";
const SEND_FAILED = "The email could not be sent";

function emailLink({ notifier, linkUrl, payment }: PortalContext, subject: PortalSubject, to: string, token: string) {
  const purpose = payment ? " and to pay what is open" : "";
  return notifier.send({
    to: [to],
    cc: [],
    subject: "Your invoices and statement",
    text: `Hello ${subject.customerName},\n\nOpen your client portal to view your invoices and statement${purpose}:\n\n${linkUrl(token)}\n\nThe link works for 7 days. Do not forward it: anyone with it can open your portal.\n`,
  });
}

/** Creates a link for one of the owner's customers and emails it to the customer. */
async function sendLink(context: PortalContext, ownerId: string, customerId: string): Promise<SendLinkResult> {
  const { store, loadSubject, now } = context;
  const subject = await loadSubject(ownerId, customerId);
  if (!subject) {
    return { ok: false, notFound: true };
  }
  if (!subject.recipient) {
    return { ok: false, error: NO_EMAIL };
  }
  const token = generateToken();
  const createdAt = now();
  const id = await store.insertLink({
    ownerId,
    customerId,
    tokenHash: hashToken(token),
    sentTo: subject.recipient,
    createdAt,
    expiresAt: new Date(createdAt.getTime() + LINK_TTL_MS),
  });
  try {
    await emailLink(context, subject, subject.recipient, token);
  } catch {
    // A link nobody received must not stay usable.
    await store.revokeLink(ownerId, id.toHexString(), now());
    return { ok: false, error: SEND_FAILED };
  }
  return { ok: true, sentTo: subject.recipient };
}

export function linkOperations(context: PortalContext) {
  const { store, loadSubject, now } = context;
  return {
    sendLink: (ownerId: string, customerId: string) => sendLink(context, ownerId, customerId),

    /** The customer's recent links with their state; null when the owner has no such customer. */
    async listLinks(ownerId: string, customerId: string): Promise<LinkView[] | null> {
      if (!(await loadSubject(ownerId, customerId))) {
        return null;
      }
      return (await store.listLinks(ownerId, customerId)).map((link) => ({
        id: link._id.toHexString(),
        sentTo: link.sentTo,
        createdAt: link.createdAt,
        expiresAt: link.expiresAt,
        state: linkStateOf(link, now()),
      }));
    },

    /** Revokes one of the owner's active links; the sessions it started stop working at once. */
    revokeLink: (ownerId: string, linkId: string): Promise<boolean> => store.revokeLink(ownerId, linkId, now()),
  };
}
