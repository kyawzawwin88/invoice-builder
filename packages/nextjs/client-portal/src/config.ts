export type PortalEnv = Readonly<Record<string, string | undefined>>;

export const LOGIN_PATH = "/portal/login";

/** Strips trailing slashes in one linear pass (a `/\/+$/` regex backtracks quadratically). */
export function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value[end - 1] === "/") {
    end -= 1;
  }
  return value.slice(0, end);
}

/**
 * The URL emailed to the customer. The base comes from configuration, never from the request:
 * the request host is not trusted for a link that grants access. The app's own override wins,
 * because each app listens on its own address.
 */
export function linkUrl(appId: string, token: string, env: PortalEnv): string {
  const override = `PORTAL_BASE_URL_${appId.toUpperCase().replaceAll("-", "_")}`;
  const base = env[override] || env.PORTAL_BASE_URL;
  if (!base) {
    throw new Error("Missing required environment variable PORTAL_BASE_URL");
  }
  return `${trimTrailingSlashes(base)}${LOGIN_PATH}/${encodeURIComponent(token)}`;
}
