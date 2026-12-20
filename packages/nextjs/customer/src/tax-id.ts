import { z } from "zod";
import type { Fetcher } from "./sync-providers";
import { NOT_CHECKED, type TaxIdCheck, type TaxIdStatus } from "./tax-id-status";

/** Checks one customer's tax ID against the rules of its country. Never throws. */
export type TaxIdChecker = (country: string, taxId: string) => Promise<TaxIdCheck>;

/** The checker that never checks: used where no validation service is wired. */
export const skipTaxIdChecks: TaxIdChecker = async () => NOT_CHECKED;

/** VIES REST payloads, exported so the contract validation can check them. */
export const viesRequestSchema = z.object({
  countryCode: z.string().length(2),
  vatNumber: z.string().min(1),
});
export type ViesRequest = z.infer<typeof viesRequestSchema>;

export const viesResponseSchema = z.looseObject({
  valid: z.boolean(),
  countryCode: z.string().optional(),
  vatNumber: z.string().optional(),
  requestDate: z.string().optional(),
  /** VIES reports a member-state outage as `valid: false` with an error such as `MS_UNAVAILABLE`. */
  userError: z.string().optional(),
});
export type ViesResponse = z.infer<typeof viesResponseSchema>;

export const VIES_URL = "https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number";
export const VIES_TIMEOUT_MS = 5000;

/** VIES country codes by lower-case country name or code. Greece is `EL` in VIES. */
const EU_COUNTRIES: Record<string, string> = {};
for (const [code, names] of Object.entries({
  AT: ["austria"],
  BE: ["belgium"],
  BG: ["bulgaria"],
  HR: ["croatia"],
  CY: ["cyprus"],
  CZ: ["czech republic", "czechia"],
  DK: ["denmark"],
  EE: ["estonia"],
  FI: ["finland"],
  FR: ["france"],
  DE: ["germany"],
  EL: ["greece", "gr"],
  HU: ["hungary"],
  IE: ["ireland"],
  IT: ["italy"],
  LV: ["latvia"],
  LT: ["lithuania"],
  LU: ["luxembourg"],
  MT: ["malta"],
  NL: ["netherlands", "the netherlands"],
  PL: ["poland"],
  PT: ["portugal"],
  RO: ["romania"],
  SK: ["slovakia"],
  SI: ["slovenia"],
  ES: ["spain"],
  SE: ["sweden"],
})) {
  EU_COUNTRIES[code.toLowerCase()] = code;
  for (const name of names) {
    EU_COUNTRIES[name] = code;
  }
}

const ABN_WEIGHTS = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];

/** The official ABN check: 11 digits; subtract 1 from the first, weight the digits, sum divisible by 89. */
export function isValidAbn(raw: string): boolean {
  const digits = raw.replaceAll(/\s/g, "");
  if (!/^\d{11}$/.test(digits)) {
    return false;
  }
  const total = [...digits].reduce(
    (sum, digit, index) => sum + (Number(digit) - (index === 0 ? 1 : 0)) * ABN_WEIGHTS[index],
    0,
  );
  return total % 89 === 0;
}

function compact(taxId: string): string {
  return taxId.replaceAll(/[\s.-]/g, "").toUpperCase();
}

const AUSTRALIA = new Set(["australia", "au"]);

export interface TaxIdCheckerOptions {
  fetcher?: Fetcher;
  now?: () => Date;
  timeoutMs?: number;
}

/**
 * Australian ABNs are checked locally. EU VAT numbers are checked with the VIES REST service,
 * called from server code only. Any other country, or an empty tax ID, is `not_checked`.
 * An outage, timeout, bad response or error leaves the ID `unverified`, never an error.
 */
export function createTaxIdChecker({
  fetcher = (url, init) => fetch(url, init),
  now = () => new Date(),
  timeoutMs = VIES_TIMEOUT_MS,
}: TaxIdCheckerOptions = {}): TaxIdChecker {
  const result = (status: TaxIdStatus): TaxIdCheck => ({ status, checkedAt: now() });

  async function viesStatus(code: string, taxId: string): Promise<TaxIdStatus> {
    const prefixes = code === "EL" ? ["EL", "GR"] : [code];
    const prefix = prefixes.find((candidate) => taxId.startsWith(candidate));
    const request = viesRequestSchema.safeParse({
      countryCode: code,
      vatNumber: prefix ? taxId.slice(prefix.length) : taxId,
    });
    if (!request.success) {
      return "invalid";
    }
    try {
      const response = await fetcher(VIES_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(request.data),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const parsed = viesResponseSchema.safeParse(await response.json());
      if (!response.ok || !parsed.success) {
        return "unverified";
      }
      const { valid, userError } = parsed.data;
      if (valid) {
        return "valid";
      }
      return userError === undefined || userError === "INVALID" || userError === "INVALID_INPUT" ? "invalid" : "unverified";
    } catch {
      return "unverified";
    }
  }

  return async (country, rawTaxId) => {
    const taxId = compact(rawTaxId);
    const name = country.trim().toLowerCase();
    if (taxId === "") {
      return NOT_CHECKED;
    }
    if (AUSTRALIA.has(name)) {
      return result(isValidAbn(taxId) ? "valid" : "invalid");
    }
    const code = EU_COUNTRIES[name];
    return code ? result(await viesStatus(code, taxId)) : NOT_CHECKED;
  };
}
