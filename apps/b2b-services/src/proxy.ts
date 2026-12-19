import { createAuthProxy } from "@invoice-builder/nextjs-auth/proxy";

/** Login gate: every route except /login, /register and static assets requires a session. */
export const proxy = createAuthProxy();

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\..*).*)"],
};
