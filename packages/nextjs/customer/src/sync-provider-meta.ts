import type { Mapping } from "./sync-mapping";
import type { ProviderId } from "./sync-provider-types";

interface Meta {
  label: string;
  fields: Record<string, string>;
  defaultMapping: Mapping;
}

export const PROVIDERS: Record<ProviderId, Meta> = {
  xero: {
    label: "Xero",
    fields: {
      name: "Name",
      email: "Email address",
      taxNumber: "Tax number",
      currency: "Default currency",
      line1: "Address line 1",
      line2: "Address line 2",
      city: "City",
      region: "Region",
      postalCode: "Postal code",
      country: "Country",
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
      name: "Display name",
      company: "Company name",
      email: "Email address",
      currency: "Currency",
      line1: "Billing address line 1",
      line2: "Billing address line 2",
      city: "City",
      region: "State or region",
      postalCode: "Postal code",
      country: "Country",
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
      name: "Company, else contact name",
      company: "Company",
      contactName: "Contact name",
      email: "Email address",
      line1: "Address",
      city: "City",
      region: "State or region",
      postalCode: "Postal code",
      country: "Country",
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
