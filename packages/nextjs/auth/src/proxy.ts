import { NextResponse, type NextRequest } from "next/server";
import { HOME_PATH, LOGIN_PATH, SESSION_COOKIE } from "./next-auth";
import { getAuthService } from "./runtime";
import type { AuthService } from "./service";

export const REGISTER_PATH = "/register";
const AUTH_PATHS = new Set([LOGIN_PATH, REGISTER_PATH]);

export interface AuthProxyOptions {
  getService?: () => Promise<AuthService>;
}

/** Static assets: Next.js build output and anything that looks like a file (`/favicon.ico`). */
export function isStaticAsset(pathname: string): boolean {
  return pathname.startsWith("/_next/") || /\.[a-z0-9]+$/i.test(pathname);
}

/**
 * The login gate every app wires in as its `proxy.ts`. It runs before any route renders and
 * validates the session against the shared session store (not merely the cookie's presence).
 * `/login`, `/register` and static assets are exempt, so the redirect cannot loop; a signed-in
 * user opening an auth page is sent to the app home.
 */
export function createAuthProxy({ getService = () => getAuthService() }: AuthProxyOptions = {}) {
  return async function proxy(request: NextRequest): Promise<NextResponse> {
    const { pathname } = request.nextUrl;
    if (isStaticAsset(pathname)) {
      return NextResponse.next();
    }
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const user = token ? await (await getService()).validateSession(token) : null;
    if (AUTH_PATHS.has(pathname)) {
      return user ? NextResponse.redirect(new URL(HOME_PATH, request.url)) : NextResponse.next();
    }
    return user ? NextResponse.next() : NextResponse.redirect(new URL(LOGIN_PATH, request.url));
  };
}
