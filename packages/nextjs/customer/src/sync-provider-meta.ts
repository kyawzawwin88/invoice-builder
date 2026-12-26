import { PROVIDER_FIELDS } from "./messages/sync-fields";
import type { Mapping } from "./sync-mapping";
import type { ProviderId } from "./sync-provider-types";

interface Meta {
  label: string;
  fields: Record<string, string>;
  defaultMapping: Mapping;
}

const FIELD = PROVIDER_FIELDS.en;

export const PROVIDERS: Record<ProviderId, Meta> = {
  xero: {
    label: "Xero",
    fields: {
      name: FIELD.name,
      email: FIELD.email,
      taxNumber: FIELD.taxNumber,
      currency: FIELD.defaultCurrency,
      line1: FIELD.line1,
      line2: FIELD.line2,
      city: FIELD.city,
      region: FIELD.region,
      postalCode: FIELD.postalCode,
      country: FIELD.country,
    },
    defaultMapping: {
      name: "name",
      billingEmail: "email",
      line1: "line1",
      line2: "line2",
      city: "city",
      region: "region",
      postalCode: "postalCode",
      country: "country",
      taxId: "taxNumber",
      defaultCurrency: "currency",
    },
  },
  quickbooks: {
    label: "QuickBooks Online",
    fields: {
      name: FIELD.displayName,
      company: FIELD.companyName,
      email: FIELD.email,
      currency: FIELD.currency,
      line1: FIELD.billingLine1,
      line2: FIELD.billingLine2,
      city: FIELD.city,
      region: FIELD.stateOrRegion,
      postalCode: FIELD.postalCode,
      country: FIELD.country,
    },
    defaultMapping: {
      name: "name",
      billingEmail: "email",
      line1: "line1",
      line2: "line2",
      city: "city",
      region: "region",
      postalCode: "postalCode",
      country: "country",
      defaultCurrency: "currency",
    },
  },
  hubspot: {
    label: "HubSpot",
    fields: {
      name: FIELD.companyElseContact,
      company: FIELD.company,
      contactName: FIELD.contactName,
      email: FIELD.email,
      line1: FIELD.address,
      city: FIELD.city,
      region: FIELD.stateOrRegion,
      postalCode: FIELD.postalCode,
      country: FIELD.country,
    },
    defaultMapping: {
      name: "name",
      billingEmail: "email",
      line1: "line1",
      city: "city",
      region: "region",
      postalCode: "postalCode",
      country: "country",
    },
  },
};
