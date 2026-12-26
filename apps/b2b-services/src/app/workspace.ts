import { createWorkspacePages, createWorkspaceRoutes } from "@invoice-builder/nextjs-workspace";
import * as actions from "./actions";
import { removeRecord, saveRecord } from "./actions";
import { signOut } from "../domains/identity/actions";
import { app } from "../domains/milestone-billing/entry";
import { RECORD_KINDS } from "../domains/milestone-billing/record-kinds";
import { term } from "./term";

/** This app's route pages: the shared workspace pages, given this app's id and server actions. */
export const pages = createWorkspacePages({ appId: app.id, term, actions, signOut, records: { kinds: RECORD_KINDS, saveRecord, removeRecord } });

/** This app's route handlers: the shared workspace routes, given this app's id. */
export const routes = createWorkspaceRoutes(app.id);
