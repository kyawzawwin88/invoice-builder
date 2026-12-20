import { createHash, randomBytes } from "node:crypto";

/** 256 bits of randomness: a link or session token cannot be guessed. */
export const TOKEN_BYTES = 32;

export const generateToken = (): string => randomBytes(TOKEN_BYTES).toString("base64url");

/** Only this hash is stored; the token itself exists in the emailed link and the visitor's cookie. */
export const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");
