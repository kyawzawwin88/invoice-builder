import { createWorkspacePages } from "@invoice-builder/nextjs-workspace";
import * as actions from "./actions";
import { signOut } from "../domains/identity/actions";
import { app } from "../domains/multi-currency-billing/entry";

/** This app's route pages: the shared workspace pages, given this app's id and server actions. */
export const pages = createWorkspacePages({ appId: app.id, actions, signOut });
