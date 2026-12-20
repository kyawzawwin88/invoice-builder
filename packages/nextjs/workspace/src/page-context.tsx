import type { ReactNode } from "react";
import { SideNav, getApp, type AppId, type NavSection } from "@invoice-builder/nextjs-app-shell";
import { createAuth } from "@invoice-builder/nextjs-auth";
import type { AutopayActions, WorkspaceActions } from "./actions";
import { createWorkspaceServices } from "./services";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;
export type IdParams = Promise<{ id: string }>;

export interface WorkspacePagesOptions {
  appId: AppId;
  /** The app's own `"use server"` actions: forms must receive server actions, not plain functions. */
  actions: WorkspaceActions;
  signOut: () => Promise<void>;
  /** The app's own `"use server"` autopay actions; an app that passes none shows no autopay section. */
  autopay?: AutopayActions;
  /** App-specific sections shown on the customer page after autopay, such as the app's own billing setup. */
  customerSections?: (customerId: string) => ReactNode;
}

/** What every page of one app shares: its session checks, services, actions and side navigation. */
export function createPageContext({ appId, signOut, ...options }: WorkspacePagesOptions) {
  // Authenticated pages only: login and register render AppShell without the side navigation.
  const sideNav = (current?: NavSection) => <SideNav current={current} signOut={signOut} />;
  return { ...options, ...createWorkspaceServices(appId), auth: createAuth(), app: getApp(appId), sideNav };
}

export type PageContext = ReturnType<typeof createPageContext>;
