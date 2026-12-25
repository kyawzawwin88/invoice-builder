import { createWorkspacePages, createWorkspaceRoutes } from "@invoice-builder/nextjs-workspace";
import * as actions from "./actions";
import { signOut } from "../domains/identity/actions";
import { app } from "../domains/multi-currency-billing/entry";
import { SETTLEMENT_DETAILS } from "../domains/multi-currency-billing/settlement";
import { term } from "./term";

/** This app's route pages: the shared workspace pages, given this app's id and server actions. */
export const pages = createWorkspacePages({ appId: app.id, term, actions, signOut, settlementDetails: SETTLEMENT_DETAILS });

/** This app's route handlers: the shared workspace routes, given this app's id. */
export const routes = createWorkspaceRoutes(app.id);
