"use client";

import type { ReactNode } from "react";
import { GlassButton, GlassSelect } from "@invoice-builder/nextjs-app-shell";
import { translator } from "@invoice-builder/nextjs-app-shell/i18n";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { localizeMessage } from "./localize";
import { FIELD_LABELS } from "./messages/fields";
import { SYNC_TEXT } from "./messages/sync";
import { PROVIDER_FIELDS } from "./messages/sync-fields";
import { SYNC_NOTICES, SYNC_PROBLEMS } from "./messages/sync-outcomes";
import { SYNC_FIELDS } from "./sync-mapping";
import { Run } from "./sync-run";
import type { ProviderView } from "./sync-service";

type FormAction = (formData: FormData) => void | Promise<void>;

export interface SyncPanelActions {
  connect: FormAction;
  disconnect: FormAction;
  saveMapping: FormAction;
  sync: FormAction;
}

export interface SyncPanelProps {
  providers: readonly ProviderView[];
  actions: SyncPanelActions;
  /** The provider the last action was about, with its outcome. */
  provider?: string;
  notice?: string;
  problem?: string;
}

/** What a provider offers before it is connected: a connect button, or why there is none. */
function Disconnected({ view, action, hidden }: Readonly<{ view: ProviderView; action: SyncPanelActions["connect"]; hidden: ReactNode }>) {
  const t = useMessages(SYNC_TEXT);
  if (!view.configured) {
    return <p>{t("notSetUp", { provider: view.label })}</p>;
  }
  return (
    <form action={action}>
      {hidden}
      <GlassButton type="submit">{t("connect", { provider: view.label })}</GlassButton>
    </form>
  );
}

function Mapping({ view, action, hidden }: Readonly<{ view: ProviderView; action: SyncPanelActions["saveMapping"]; hidden: ReactNode }>) {
  const t = useMessages(SYNC_TEXT);
  const label = useMessages(FIELD_LABELS);
  const locale = useLocale();
  const options = [
    { value: "", label: t("notSynced") },
    ...Object.entries(view.fields).map(([value, name]) => ({ value, label: localizeMessage(PROVIDER_FIELDS, name, locale) })),
  ];
  return (
    <form action={action}>
      {hidden}
      <fieldset>
        <legend>{t("mapping")}</legend>
        {SYNC_FIELDS.map((field) => (
          <GlassSelect
            key={field}
            label={label(field)}
            options={options}
            id={`${view.id}-map-${field}`}
            name={`map-${field}`}
            defaultValue={view.mapping[field] ?? ""}
          />
        ))}
      </fieldset>
      <GlassButton type="submit">{t("saveMapping")}</GlassButton>
    </form>
  );
}

function Provider({ view, actions }: Readonly<{ view: ProviderView; actions: SyncPanelActions }>) {
  const t = useMessages(SYNC_TEXT);
  const { id, label } = view;
  const hidden = <input type="hidden" name="provider" value={id} />;
  return (
    <section aria-labelledby={`sync-${id}`}>
      <h3 id={`sync-${id}`}>{label}</h3>
      {view.connected ? (
        <>
          <p>
            <span className="ib-badge ib-badge--success">{t("connected")}</span>
          </p>
          <form action={actions.sync}>
            {hidden}
            <GlassButton type="submit">{t("syncNow")}</GlassButton>
          </form>
          {view.run && view.run.status !== "succeeded" ? (
            <form action={actions.sync}>
              {hidden}
              <GlassButton type="submit">{t("retry")}</GlassButton>
            </form>
          ) : null}
          {view.run ? <Run run={view.run} /> : <p>{t("noSync")}</p>}
          <Mapping view={view} action={actions.saveMapping} hidden={hidden} />
          <form action={actions.disconnect}>
            {hidden}
            <GlassButton type="submit">{t("disconnect", { provider: label })}</GlassButton>
          </form>
        </>
      ) : (
        <Disconnected view={view} action={actions.connect} hidden={hidden} />
      )}
    </section>
  );
}

/** The message for the outcome codes in the URL, when they name a known provider and code. */
function useOutcome({ providers, provider, notice, problem }: Omit<SyncPanelProps, "actions">) {
  const locale = useLocale();
  const about = providers.find((view) => view.id === provider);
  if (about && notice !== undefined && Object.hasOwn(SYNC_NOTICES.en, notice)) {
    const key = notice as "connected";
    return { message: translator(SYNC_NOTICES, locale)(key, { provider: about.label }), alert: false };
  }
  if (about && problem !== undefined && Object.hasOwn(SYNC_PROBLEMS.en, problem)) {
    const key = problem as "denied";
    return { message: translator(SYNC_PROBLEMS, locale)(key, { provider: about.label }), alert: true };
  }
  return null;
}

/** Connect, map, sync, and review customers from Xero, QuickBooks Online and HubSpot. */
export function SyncPanel({ providers, actions, provider, notice, problem }: Readonly<SyncPanelProps>) {
  const t = useMessages(SYNC_TEXT);
  const outcome = useOutcome({ providers, provider, notice, problem });
  return (
    <div>
      {outcome ? <p role={outcome.alert ? "alert" : "status"}>{outcome.message}</p> : null}
      <p>
        {t("intro")} {t("conflictRule")}
      </p>
      {providers.map((view) => (
        <Provider key={view.id} view={view} actions={actions} />
      ))}
    </div>
  );
}
