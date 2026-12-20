import { NextResponse } from "next/server";
import { LOGIN_PATH } from "./config";
import { PORTAL_COOKIE, PORTAL_PATH, type GetPortalService } from "./session";

/**
 * `GET /portal/login/[token]`: trades the emailed token for a portal session cookie and sends the
 * visitor to the portal, so the token never stays in the address bar or a Referer header.
 */
export function createPortalLoginRoute(getService: GetPortalService, secure = process.env.NODE_ENV === "production") {
  return {
    async GET(request: Request, context: { params: Promise<{ token: string }> }): Promise<Response> {
      const { token } = await context.params;
      const session = await (await getService()).startSession(token);
      const response = NextResponse.redirect(new URL(session ? PORTAL_PATH : `${LOGIN_PATH}/invalid`, request.url));
      response.headers.set("Referrer-Policy", "no-referrer");
      response.headers.set("Cache-Control", "private, no-store");
      if (session) {
        response.cookies.set(PORTAL_COOKIE, session.token, {
          httpOnly: true,
          sameSite: "lax",
          secure,
          path: PORTAL_PATH,
          expires: session.expiresAt,
        });
      }
      return response;
    },
  };
}
