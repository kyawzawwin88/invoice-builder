/** Files whose text is not interface text in the reader's language. Keep each entry narrow. */
const FILES: readonly RegExp[] = [
  // Message catalogues: the one place the wording belongs.
  /\/src\/messages\//,
];

/** Product, provider and language names: the same in every language. */
const NAMES = /Invoice Builder|QuickBooks Online|QuickBooks|HubSpot|Xero|English|မြန်မာ/g;

/** A class list built on the design tokens, kept in a map by tone. */
const TOKEN_CLASS = /^[a-z-]+-\[var\(--lq-[\w-]+\)\]$/;

/** Properties that match a visible name but are read by another service: a webhook's reply. */
export const MACHINE_PROPERTIES: ReadonlySet<string> = new Set(["invalidMessage"]);

export const isAllowedFile = (path: string): boolean => FILES.some((pattern) => pattern.test(path));

/** What is left of a text once the parts no language translates are taken out. */
export const translatable = (text: string): string => (TOKEN_CLASS.test(text) ? "" : text.replace(NAMES, ""));
