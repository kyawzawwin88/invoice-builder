import { createWorkspacePages, createWorkspaceRoutes } from "@invoice-builder/nextjs-workspace";
import { createElement } from "react";
import * as actions from "./actions";
import { beginAutopaySetup, createRecurringInvoice, disableAutopay, enableAutopay } from "./actions";
import { RecurringInvoiceForm } from "../domains/recurring-invoicing/recurring-form";
import { signOut } from "../domains/identity/actions";
import { app } from "../domains/recurring-invoicing/entry";

/** This app's route pages: the shared workspace pages, given this app's id and server actions. */
export const pages = createWorkspacePages({ appId: app.id, actions, signOut, autopay: { beginSetup: beginAutopaySetup, enableAutopay, disableAutopay },
  customerSections: (customerId) =>
    createElement(RecurringInvoiceForm, { action: createRecurringInvoice.bind(null, customerId) }),
});

/** This app's route handlers: the shared workspace routes, given this app's id. */
export const routes = createWorkspaceRoutes(app.id);
