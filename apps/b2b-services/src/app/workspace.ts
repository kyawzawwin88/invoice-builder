import { CONTRACT_AND_PROJECT_KINDS } from "@invoice-builder/nextjs-customer-records";
import { createWorkspacePages, createWorkspaceRoutes } from "@invoice-builder/nextjs-workspace";
import * as actions from "./actions";
import { removeRecord, saveRecord } from "./actions";
import { signOut } from "../domains/identity/actions";
import { app } from "../domains/milestone-billing/entry";

/** This app's route pages: the shared workspace pages, given this app's id and server actions. */
export const pages = createWorkspacePages({ appId: app.id, actions, signOut, records: { kinds: CONTRACT_AND_PROJECT_KINDS, saveRecord, removeRecord } });

/** This app's route handlers: the shared workspace routes, given this app's id. */
export const routes = createWorkspaceRoutes(app.id);
