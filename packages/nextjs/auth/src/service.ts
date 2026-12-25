import { isAppId, type AppId } from "@invoice-builder/nextjs-app-shell";
import { ObjectId } from "mongodb";
import {
  decryptEmail,
  emailBlindIndex,
  encryptEmail,
  generateToken,
  hashToken,
} from "./crypto";
import { SESSION_TTL_MS, type AuthConfig } from "./config";
import { hashPassword, verifyPassword } from "./password";
import type { AuthErrorKey } from "./messages/errors";
import type { AuthStore } from "./store";
import { validateCredentials, type Credentials } from "./validation";

export interface SessionUser {
  userId: string;
  email: string;
  /** The app the user chose to work in; absent until they pick one. */
  selectedApp?: AppId;
}

export type RegisterResult = { ok: true } | { ok: false; error: AuthErrorKey };
export type SignInResult =
  | { ok: true; token: string; expiresAt: Date }
  | { ok: false; error: AuthErrorKey };

export interface AuthService {
  register(credentials: Credentials): Promise<RegisterResult>;
  signIn(credentials: Credentials): Promise<SignInResult>;
  validateSession(token: string): Promise<SessionUser | null>;
  signOut(token: string): Promise<void>;
  selectApp(userId: string, appId: AppId): Promise<void>;
}

type ServiceConfig = Pick<AuthConfig, "emailKey" | "hmacKey">;

function createSignIn(store: AuthStore, config: ServiceConfig, now: () => Date): AuthService["signIn"] {
  // Verified when the email is unknown so both failures cost one argon2 verification.
  let decoyHash: Promise<string> | undefined;

  return async (credentials) => {
    const invalid = validateCredentials(credentials);
    if (invalid) {
      return { ok: false, error: "invalidLogin" };
    }
    const user = await store.findUserByEmailIndex(
      emailBlindIndex(credentials.email, config.hmacKey),
    );
    decoyHash ??= hashPassword(generateToken());
    const verified = await verifyPassword(user?.passwordHash ?? (await decoyHash), credentials.password);
    if (!user || !verified) {
      return { ok: false, error: "invalidLogin" };
    }
    const token = generateToken();
    const createdAt = now();
    const expiresAt = new Date(createdAt.getTime() + SESSION_TTL_MS);
    await store.insertSession({
      tokenHash: hashToken(token),
      userId: user._id,
      createdAt,
      expiresAt,
    });
    return { ok: true, token, expiresAt };
  };
}

export function createAuthService(
  store: AuthStore,
  config: ServiceConfig,
  now: () => Date = () => new Date(),
): AuthService {
  return {
    async register(credentials) {
      const invalid = validateCredentials(credentials);
      if (invalid) {
        return { ok: false, error: invalid };
      }
      const id = await store.insertUser({
        emailIndex: emailBlindIndex(credentials.email, config.hmacKey),
        emailCipher: encryptEmail(credentials.email, config.emailKey),
        passwordHash: await hashPassword(credentials.password),
        createdAt: now(),
      });
      return id ? { ok: true } : { ok: false, error: "duplicateEmail" };
    },

    signIn: createSignIn(store, config, now),

    async validateSession(token) {
      const session = await store.findSessionByTokenHash(hashToken(token));
      if (!session || session.expiresAt <= now()) {
        return null;
      }
      const user = await store.findUserById(session.userId);
      if (!user) {
        return null;
      }
      return {
        userId: user._id.toHexString(),
        email: decryptEmail(user.emailCipher, config.emailKey),
        ...(isAppId(user.selectedApp) && { selectedApp: user.selectedApp }),
      };
    },

    selectApp(userId, appId) {
      return store.setSelectedApp(new ObjectId(userId), appId);
    },

    signOut(token) {
      return store.deleteSessionByTokenHash(hashToken(token));
    },
  };
}
