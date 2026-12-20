import { createWorkspacePages, createWorkspaceRoutes } from "@invoice-builder/nextjs-workspace";
import * as actions from "./actions";
import { disableAutopay, enableAutopay } from "./actions";
import { signOut } from "../domains/identity/actions";
import { app } from "../domains/recurring-invoicing/entry";

/** This app's route pages: the shared workspace pages, given this app's id and server actions. */
export const pages = createWorkspacePages({ appId: app.id, actions, signOut, autopay: { enableAutopay, disableAutopay } });

/** This app's route handlers: the shared workspace routes, given this app's id. */
export const routes = createWorkspaceRoutes(app.id);
