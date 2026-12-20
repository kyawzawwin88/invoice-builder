import { createWorkspacePages, createWorkspaceRoutes } from "@invoice-builder/nextjs-workspace";
import * as actions from "./actions";
import { removeRecord, saveRecord } from "./actions";
import { signOut } from "../domains/identity/actions";
import { app } from "../domains/timesheet-invoicing/entry";
import { RECORD_KINDS } from "../domains/timesheet-invoicing/placement";

/** This app's route pages: the shared workspace pages, given this app's id and server actions. */
export const pages = createWorkspacePages({ appId: app.id, actions, signOut, records: { kinds: RECORD_KINDS, saveRecord, removeRecord } });

/** This app's route handlers: the shared workspace routes, given this app's id. */
export const routes = createWorkspaceRoutes(app.id);
