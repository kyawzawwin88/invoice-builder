import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadAuthConfig } from "./config";
import { loadRootEnv } from "./env";

const KEY = "AUTH_EMAIL_ENCRYPTION_KEY";
const VALUE = Buffer.alloc(32, 1).toString("base64");
const OTHER = Buffer.alloc(32, 2).toString("base64");

describe("loadRootEnv", () => {
  let root: string;
  let appDir: string;
  let saved: NodeJS.ProcessEnv;

  beforeEach(() => {
    saved = { ...process.env };
    delete process.env[KEY];
    root = mkdtempSync(join(tmpdir(), "root-env-"));
    appDir = join(root, "apps", "demo");
    mkdirSync(appDir, { recursive: true });
  });

  afterEach(() => {
    for (const name of Object.keys(process.env)) delete process.env[name];
    Object.assign(process.env, saved);
    rmSync(root, { recursive: true, force: true });
  });

  it("makes variables from the root .env visible to auth config", () => {
    writeFileSync(
      join(root, ".env"),
      `MONGODB_URI=mongodb://x\n${KEY}=${VALUE}\nAUTH_EMAIL_HMAC_KEY=${VALUE}\n`,
    );
    loadRootEnv(appDir);
    expect(loadAuthConfig(process.env).emailKey.toString("base64")).toBe(VALUE);
  });

  it("keeps the process env value over the root .env value", () => {
    process.env[KEY] = OTHER;
    writeFileSync(join(root, ".env"), `${KEY}=${VALUE}\n`);
    loadRootEnv(appDir);
    expect(process.env[KEY]).toBe(OTHER);
  });

  it("keeps an app-level .env value over the root .env value", () => {
    writeFileSync(join(root, ".env"), `${KEY}=${VALUE}\n`);
    process.env[KEY] = OTHER;
    loadRootEnv(appDir);
    expect(process.env[KEY]).toBe(OTHER);
  });

  it("still fails naming the variable when it is set nowhere", () => {
    loadRootEnv(appDir);
    expect(() => loadAuthConfig(process.env)).toThrow(KEY);
  });
});
