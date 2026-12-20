import { HOME_PATH, LOGIN_PATH, NextResponse, SESSION_COOKIE, type NextRequest } from "./next-auth";
import { getAuthService } from "./runtime";
import type { AuthService } from "./service";

export const REGISTER_PATH = "/register";
const AUTH_PATHS = new Set([LOGIN_PATH, REGISTER_PATH]);
const ROOT_PATH = "/";

export interface AuthProxyOptions {
  getService?: () => Promise<AuthService>;
}

/** Static assets: Next.js build output and anything that looks like a file (`/favicon.ico`). */
export function isStaticAsset(pathname: string): boolean {
  return pathname.startsWith("/_next/") || /\.[a-z0-9]+$/i.test(pathname);
}

/**
 * Machine callbacks (QStash deliveries) carry no session cookie. Each such route verifies its
 * own request signature, so the login gate lets this prefix through.
 */
export const WEBHOOK_PREFIX = "/api/webhooks/";

/**
 * The customer client portal. Its visitors are customers, not workspace users: they hold a portal
 * session (a different cookie) that the portal routes validate themselves. Nothing under this
 * prefix reads the workspace session, so it never grants workspace access.
 */
export const PORTAL_PREFIX = "/portal";

const isPortalPath = (pathname: string) => pathname === PORTAL_PREFIX || pathname.startsWith(`${PORTAL_PREFIX}/`);

/**
 * The login gate every app wires in as its `proxy.ts`. It runs before any route renders and
 * validates the session against the shared session store (not merely the cookie's presence).
 * `/login`, `/register`, static assets, the client portal and signature-checked webhooks are exempt, so the redirect cannot loop; a signed-in
 * user opening an auth page, or the app root, is sent to the app home (`/dashboard`).
 */
export function createAuthProxy({ getService = () => getAuthService() }: AuthProxyOptions = {}) {
  return async function proxy(request: NextRequest): Promise<NextResponse> {
    const { pathname } = request.nextUrl;
    if (isStaticAsset(pathname) || pathname.startsWith(WEBHOOK_PREFIX) || isPortalPath(pathname)) {
      return NextResponse.next();
    }
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const user = token ? await (await getService()).validateSession(token) : null;
    if (pathname === ROOT_PATH) {
      return NextResponse.redirect(new URL(user ? HOME_PATH : LOGIN_PATH, request.url));
    }
    if (AUTH_PATHS.has(pathname)) {
      return user ? NextResponse.redirect(new URL(HOME_PATH, request.url)) : NextResponse.next();
    }
    return user ? NextResponse.next() : NextResponse.redirect(new URL(LOGIN_PATH, request.url));
  };
}
