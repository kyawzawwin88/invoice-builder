import { createAuth } from "@invoice-builder/nextjs-auth";
import { notFound, redirect } from "next/navigation";
import { readMapping } from "./sync-mapping";
import { isProviderId, type ProviderId } from "./sync-providers";
import type { SyncProblem, SyncService } from "./sync-service";

type Auth = Pick<ReturnType<typeof createAuth>, "requireSession">;
export type GetSyncService = () => Promise<SyncService>;
export type HeaderReader = Pick<Headers, "get">;

/** The notices a sync page action can end with; the page words each one. */
export type SyncNotice = "connected" | "disconnected" | "mapping-saved" | "synced";

/** Where an action sends the user next. Only known codes travel in the URL, never free text. */
export function syncPageUrl(provider: ProviderId, outcome: { notice: SyncNotice } | { problem: SyncProblem }): string {
  const result = "notice" in outcome ? `notice=${outcome.notice}` : `problem=${outcome.problem}`;
  return `/customers/sync?provider=${provider}&${result}`;
}

/** The app's public address as the browser sees it, also behind a proxy. */
export function callbackUri(headers: HeaderReader, provider: ProviderId): string {
  const host = headers.get("x-forwarded-host") ?? headers.get("host") ?? "localhost:3000";
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(host);
  const proto = headers.get("x-forwarded-proto") ?? (local ? "http" : "https");
  return `${proto}://${host}/customers/sync/callback/${provider}`;
}

/**
 * Server actions of the sync page: connect, disconnect, save the mapping, sync (also the retry).
 * Plain functions, not server actions: each app re-exports them from its own `"use server"` module.
 * Each reads the provider from the form and acts only for the signed-in user.
 */
export function createSyncActions(getService: GetSyncService, readHeaders: () => Promise<HeaderReader>, auth: Auth = createAuth()) {
  async function start(formData: FormData) {
    const user = await auth.requireSession();
    const provider = formData.get("provider");
    if (!isProviderId(provider)) {
      notFound();
    }
    return { user, provider, service: await getService() };
  }

  async function connectProvider(formData: FormData): Promise<never> {
    const { user, provider, service } = await start(formData);
    const result = await service.beginConnect(user.userId, provider, callbackUri(await readHeaders(), provider));
    return redirect(result.ok ? result.url : syncPageUrl(provider, { problem: result.problem }));
  }

  async function disconnectProvider(formData: FormData): Promise<never> {
    const { user, provider, service } = await start(formData);
    await service.disconnect(user.userId, provider);
    return redirect(syncPageUrl(provider, { notice: "disconnected" }));
  }

  async function saveSyncMapping(formData: FormData): Promise<never> {
    const { user, provider, service } = await start(formData);
    const fields = Object.keys((await service.overview(user.userId)).find((view) => view.id === provider)?.fields ?? {});
    const result = await service.saveMapping(user.userId, provider, readMapping(formData, fields));
    return redirect(syncPageUrl(provider, result.ok ? { notice: "mapping-saved" } : { problem: result.problem }));
  }

  async function syncProvider(formData: FormData): Promise<never> {
    const { user, provider, service } = await start(formData);
    const result = await service.sync(user.userId, provider);
    return redirect(syncPageUrl(provider, result.ok ? { notice: "synced" } : { problem: result.problem }));
  }

  return { connectProvider, disconnectProvider, saveSyncMapping, syncProvider };
}

export type SyncActions = ReturnType<typeof createSyncActions>;

/**
 * The OAuth callback of each provider. The route file passes the `provider` path segment as `params`.
 * Without a session the user is sent to sign in; a bad `state` saves nothing.
 */
export function createSyncCallbackRoute(getService: GetSyncService, auth: Auth = createAuth()) {
  return {
    async GET(request: Request, context: { params: Promise<{ provider: string }> }): Promise<Response> {
      const user = await auth.requireSession();
      const { provider } = await context.params;
      if (!isProviderId(provider)) {
        notFound();
      }
      const query = Object.fromEntries(new URL(request.url).searchParams);
      const result = await (await getService()).completeConnect(
        user.userId,
        provider,
        query,
        callbackUri(request.headers, provider),
      );
      const location = syncPageUrl(provider, result.ok ? { notice: "connected" } : { problem: result.problem });
      return new Response(null, { status: 303, headers: { Location: location } });
    },
  };
}
