import { generateToken, hashToken } from "./token";
import { linkStateOf, SESSION_TTL_MS, type PortalContext, type PortalSession } from "./types";

export function sessionOperations({ store, now }: PortalContext) {
  return {
    /** Trades a link token for a portal session token; null for an unknown, expired or revoked link. */
    async startSession(linkToken: string): Promise<{ token: string; expiresAt: Date } | null> {
      const link = await store.findLinkByHash(hashToken(linkToken));
      if (!link || linkStateOf(link, now()) !== "active") {
        return null;
      }
      const createdAt = now();
      const token = generateToken();
      const expiresAt = new Date(Math.min(createdAt.getTime() + SESSION_TTL_MS, link.expiresAt.getTime()));
      await store.insertSession({
        tokenHash: hashToken(token),
        linkId: link._id,
        ownerId: link.ownerId,
        customerId: link.customerId,
        createdAt,
        expiresAt,
      });
      return { token, expiresAt };
    },

    /** The session a token belongs to, while it and its link are still valid. */
    async resolve(sessionToken: string): Promise<PortalSession | null> {
      const session = await store.findSessionByHash(hashToken(sessionToken));
      if (!session || session.expiresAt.getTime() <= now().getTime()) {
        return null;
      }
      const link = await store.findLinkById(session.linkId);
      if (!link || linkStateOf(link, now()) !== "active") {
        return null;
      }
      return { ownerId: session.ownerId, customerId: session.customerId };
    },

    endSession: (sessionToken: string): Promise<void> => store.deleteSession(hashToken(sessionToken)),
  };
}
