export type AppId =
  | "freelancers"
  | "small-business"
  | "recruitment"
  | "b2b-services"
  | "subcontractors"
  | "cross-border";

export interface AppDefinition {
  id: AppId;
  name: string;
  useCase: string;
  port: number;
  url: string;
}

interface AppSeed {
  name: string;
  useCase: string;
  port: number;
  envKey: string;
}

const SEEDS: Record<AppId, AppSeed> = {
  freelancers: {
    name: "Freelancers",
    useCase: "Recurring invoices and payment chasing",
    port: 3001,
    envKey: "NEXT_PUBLIC_FREELANCERS_URL",
  },
  "small-business": {
    name: "Small businesses",
    useCase: "Manual invoicing and reconciliation",
    port: 3002,
    envKey: "NEXT_PUBLIC_SMALL_BUSINESS_URL",
  },
  recruitment: {
    name: "Recruitment agencies",
    useCase: "Timesheet-based invoicing",
    port: 3003,
    envKey: "NEXT_PUBLIC_RECRUITMENT_URL",
  },
  "b2b-services": {
    name: "B2B service agencies",
    useCase: "Milestone-based billing",
    port: 3004,
    envKey: "NEXT_PUBLIC_B2B_SERVICES_URL",
  },
  subcontractors: {
    name: "Subcontractors",
    useCase: "Progress billing and outstanding payments",
    port: 3005,
    envKey: "NEXT_PUBLIC_SUBCONTRACTORS_URL",
  },
  "cross-border": {
    name: "Cross-border businesses",
    useCase: "Multi-currency billing",
    port: 3006,
    envKey: "NEXT_PUBLIC_CROSS_BORDER_URL",
  },
};

export type AppEnv = Readonly<Record<string, string | undefined>>;

/** Builds the catalog; an empty or missing env value falls back to localhost. */
export function createCatalog(env: AppEnv): Record<AppId, AppDefinition> {
  const entries = (Object.keys(SEEDS) as AppId[]).map((id) => {
    const { name, useCase, port, envKey } = SEEDS[id];
    const url = env[envKey] || `http://localhost:${port}`;
    return [id, { id, name, useCase, port, url }] as const;
  });
  return Object.fromEntries(entries) as Record<AppId, AppDefinition>;
}

// Next.js inlines NEXT_PUBLIC_* values only for literal `process.env.NAME` reads.
export const APPS: Record<AppId, AppDefinition> = createCatalog({
  NEXT_PUBLIC_FREELANCERS_URL: process.env.NEXT_PUBLIC_FREELANCERS_URL,
  NEXT_PUBLIC_SMALL_BUSINESS_URL: process.env.NEXT_PUBLIC_SMALL_BUSINESS_URL,
  NEXT_PUBLIC_RECRUITMENT_URL: process.env.NEXT_PUBLIC_RECRUITMENT_URL,
  NEXT_PUBLIC_B2B_SERVICES_URL: process.env.NEXT_PUBLIC_B2B_SERVICES_URL,
  NEXT_PUBLIC_SUBCONTRACTORS_URL: process.env.NEXT_PUBLIC_SUBCONTRACTORS_URL,
  NEXT_PUBLIC_CROSS_BORDER_URL: process.env.NEXT_PUBLIC_CROSS_BORDER_URL,
});

export const APP_LIST: readonly AppDefinition[] = Object.values(APPS);

export function getApp(id: AppId): AppDefinition {
  return APPS[id];
}

export function isAppId(value: unknown): value is AppId {
  return typeof value === "string" && Object.hasOwn(APPS, value);
}
