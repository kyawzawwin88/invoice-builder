import { createCustomerRecords, type RecordKind } from "@invoice-builder/nextjs-customer-records";
import { PLACEMENT } from "./placement";
import { getApp } from "@invoice-builder/nextjs-app-shell";
import { createWorkspaceServices } from "@invoice-builder/nextjs-workspace";

export const KINDS: readonly RecordKind[] = [PLACEMENT];

const app = getApp("recruitment");
const services = createWorkspaceServices(app.id);

/** This app's customer records, on this app's database. A customer counts only when the owner has it. */
export const records = createCustomerRecords(app.id, KINDS, async (ownerId, customerId) =>
  (await (await services.getCustomerService()).get(ownerId, customerId)) !== null,
);
