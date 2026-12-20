import { cookies } from "next/headers";
import type { PortalService, PortalSession } from "./service";

/** Not the workspace cookie (`ib_session`): a portal visitor never holds a workspace session, nor the reverse. */
export const PORTAL_COOKIE = "ib_portal";
export const PORTAL_PATH = "/portal";

export type GetPortalService = () => Promise<PortalService>;

/**
 * The portal visitor of this request, from the server-side session. The workspace and customer
 * come from here only; no request field can choose them. Null without a valid session.
 */
export async function currentPortalSession(getService: GetPortalService): Promise<PortalSession | null> {
  const token = (await cookies()).get(PORTAL_COOKIE)?.value;
  return token ? (await getService()).resolve(token) : null;
}
