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
import type { AuthStore } from "./store";
import { validateCredentials, type Credentials } from "./validation";

export const INVALID_LOGIN = "Invalid email or password";
export const DUPLICATE_EMAIL = "An account with this email already exists";

export interface SessionUser {
  userId: string;
  email: string;
  /** The app the user chose to work in; absent until they pick one. */
  selectedApp?: AppId;
}

export type RegisterResult = { ok: true } | { ok: false; error: string };
export type SignInResult =
  | { ok: true; token: string; expiresAt: Date }
  | { ok: false; error: string };

export interface AuthService {
  register(credentials: Credentials): Promise<RegisterResult>;
  signIn(credentials: Credentials): Promise<SignInResult>;
  validateSession(token: string): Promise<SessionUser | null>;
  signOut(token: string): Promise<void>;
  selectApp(userId: string, appId: AppId): Promise<void>;
}

export function createAuthService(
  store: AuthStore,
  config: Pick<AuthConfig, "emailKey" | "hmacKey">,
  now: () => Date = () => new Date(),
): AuthService {
  // Verified when the email is unknown so both failures cost one argon2 verification.
  let decoyHash: Promise<string> | undefined;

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
      return id ? { ok: true } : { ok: false, error: DUPLICATE_EMAIL };
    },

    async signIn(credentials) {
      const invalid = validateCredentials(credentials);
      if (invalid) {
        return { ok: false, error: INVALID_LOGIN };
      }
      const user = await store.findUserByEmailIndex(
        emailBlindIndex(credentials.email, config.hmacKey),
      );
      decoyHash ??= hashPassword(generateToken());
      const verified = await verifyPassword(user?.passwordHash ?? (await decoyHash), credentials.password);
      if (!user || !verified) {
        return { ok: false, error: INVALID_LOGIN };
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
    },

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
