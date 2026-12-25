import { createWorkspacePages, createWorkspaceRoutes } from "@invoice-builder/nextjs-workspace";
import { createElement } from "react";
import * as actions from "./actions";
import { beginAutopaySetup, disableAutopay, enableAutopay, resumeAutopay } from "./actions";
import { RecurringInvoiceSection } from "./recurring-section";
import { signOut } from "../domains/identity/actions";
import { app } from "../domains/recurring-invoicing/entry";
import { term } from "./term";

/** This app's route pages: the shared workspace pages, given this app's id and server actions. */
export const pages = createWorkspacePages({ appId: app.id, term, actions, signOut, autopay: { beginSetup: beginAutopaySetup, enableAutopay, resumeAutopay, disableAutopay },
  customerSections: (customerId) => createElement(RecurringInvoiceSection, { customerId }),
});

/** This app's route handlers: the shared workspace routes, given this app's id. */
export const routes = createWorkspaceRoutes(app.id);
