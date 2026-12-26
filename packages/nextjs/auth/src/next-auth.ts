import { getApp, isAppId, type AppId } from "@invoice-builder/nextjs-app-shell";
import { translator } from "@invoice-builder/nextjs-app-shell/i18n";
import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AUTH_ERRORS, type AuthErrorKey } from "./messages/errors";
import { getAuthService } from "./runtime";
import type { AuthService, SessionUser } from "./service";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "./validation";

export { NextResponse, type NextRequest } from "next/server";

export const SESSION_COOKIE = "ib_session";
export const LOGIN_PATH = "/login";
export const HOME_PATH = "/dashboard";
export const SELECT_APP_PATH = "/select-app";

/** `email` is echoed back after a failure so the form can keep it; passwords never are. */
export type FormState = { error?: string; email?: string } | undefined;
export type FormAction = (state: FormState, formData: FormData) => Promise<FormState>;

export interface AuthOptions {
  getService?: () => Promise<AuthService>;
  secure?: boolean;
}

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function readCredentials(formData: FormData) {
  return { email: field(formData, "email"), password: field(formData, "password") };
}

/** The error in the user's language, with the email echoed back. */
async function failure(error: AuthErrorKey, email: string): Promise<FormState> {
  const t = translator(AUTH_ERRORS, { language: await getLanguage() });
  return { error: t(error, { min: MIN_PASSWORD_LENGTH, max: MAX_PASSWORD_LENGTH }), email };
}

/** Registering, signing in and signing out: the actions that need no session check first. */
function accountActions(getService: () => Promise<AuthService>, secure: boolean) {
  return {
    async register(_state: FormState, formData: FormData): Promise<FormState> {
      const credentials = readCredentials(formData);
      const result = await (await getService()).register(credentials);
      if (!result.ok) {
        return failure(result.error, credentials.email);
      }
      redirect(LOGIN_PATH);
    },

    async signIn(_state: FormState, formData: FormData): Promise<FormState> {
      const credentials = readCredentials(formData);
      const result = await (await getService()).signIn(credentials);
      if (!result.ok) {
        return failure(result.error, credentials.email);
      }
      (await cookies()).set(SESSION_COOKIE, result.token, {
        httpOnly: true,
        sameSite: "lax",
        secure,
        path: "/",
        expires: result.expiresAt,
      });
      redirect(HOME_PATH);
    },

    async signOut(): Promise<void> {
      const store = await cookies();
      const token = store.get(SESSION_COOKIE)?.value;
      if (token) {
        await (await getService()).signOut(token);
      }
      store.delete(SESSION_COOKIE);
      redirect(LOGIN_PATH);
    },
  };
}

/**
 * Server-side authentication for one app. The session cookie name is the same in every app,
 * so a sign-in on one localhost port is recognised by the others; each app still validates
 * the session itself in `requireSession`.
 */
export function createAuth({
  getService = () => getAuthService(),
  secure = process.env.NODE_ENV === "production",
}: AuthOptions = {}) {
  /** The app's authorization check: a valid session is required, otherwise redirect to sign-in. */
  async function requireSession(): Promise<SessionUser> {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    const user = token ? await (await getService()).validateSession(token) : null;
    if (!user) {
      redirect(LOGIN_PATH);
    }
    return user;
  }

  return {
    requireSession,

    ...accountActions(getService, secure),

    /** Requires a session and a selected app; a user without one is sent to the selection page. */
    async requireSelectedApp(): Promise<SessionUser & { selectedApp: AppId }> {
      const { selectedApp, ...user } = await requireSession();
      if (!selectedApp) {
        redirect(SELECT_APP_PATH);
      }
      return { ...user, selectedApp };
    },

    /**
     * Stores the `appId` form field as the user's selection and sends them to that app's
     * dashboard, where the destination app runs its own `requireSession`.
     */
    async selectApp(formData: FormData): Promise<void> {
      const user = await requireSession();
      const appId = field(formData, "appId");
      if (!isAppId(appId)) {
        redirect(SELECT_APP_PATH);
      }
      await (await getService()).selectApp(user.userId, appId);
      redirect(`${getApp(appId).url}${HOME_PATH}`);
    },
  };
}

export type Auth = ReturnType<typeof createAuth>;
