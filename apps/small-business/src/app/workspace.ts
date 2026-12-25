import { createPaymentRecordCallbackRoute, createPaymentRecordPages } from "@invoice-builder/nextjs-payment-records";
import { createWorkspacePages, createWorkspaceRoutes } from "@invoice-builder/nextjs-workspace";
import * as actions from "./actions";
import { signOut } from "../domains/identity/actions";
import { app } from "../domains/manual-invoicing/entry";

/** This app's route pages: the shared workspace pages, given this app's id and server actions. */
export const pages = createWorkspacePages({
  appId: app.id,
  actions,
  signOut,
  invoiceListLinks: [{ href: "/payment-records", label: "Review queue" }],
});

/** Payment record import for reconciliation: only this app has it. */
export const paymentRecordPages = createPaymentRecordPages({ appId: app.id, actions, signOut });

/** This app's route handlers: the shared workspace routes, given this app's id. */
export const routes = createWorkspaceRoutes(app.id);
export const paymentRecordCallback = createPaymentRecordCallbackRoute(app.id);
