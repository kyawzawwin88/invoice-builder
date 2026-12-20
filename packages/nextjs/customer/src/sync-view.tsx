import type { ReactNode } from "react";
import type { SyncNotice } from "./sync-actions";
import { SYNC_FIELDS } from "./sync-mapping";
import type { ProviderView, SyncProblem } from "./sync-service";
import type { RunDoc } from "./sync-store";
import { LABELS } from "./validation";
import { GlassButton } from "@invoice-builder/nextjs-app-shell";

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

/** How a conflict is decided. Shown with every result so the rule is never a surprise. */
export const CONFLICT_RULE =
  "A synced customer keeps your edits. When you changed a field here and the provider changed it to a different value, " +
  "your value stays and the difference is listed as a conflict. When you did not change the field, the provider's value is applied.";

const NOTICES: Record<SyncNotice, string> = {
  connected: "connected.",
  disconnected: "disconnected. Customers already synced were kept.",
  "mapping-saved": "field mapping saved.",
  synced: "sync finished. See the result below.",
};

const PROBLEMS = (label: string): Record<SyncProblem, string> => ({
  "not-configured": `${label} is not set up for this app yet.`,
  "invalid-state": `The ${label} sign-in request expired or was not started here. Start again.`,
  denied: `${label} access was not approved.`,
  "connect-failed": `${label} could not be connected. Try again.`,
  "not-connected": `Connect ${label} first.`,
  busy: `A ${label} sync is already running. Wait for it to finish.`,
  "mapping-incomplete": "Map both Name and Billing email: every customer needs them.",
});

const STATUS_TONES: Record<RunDoc["status"], string> = { succeeded: "success", partial: "warning", failed: "critical" };
const STATUS_LABELS: Record<RunDoc["status"], string> = { succeeded: "Succeeded", partial: "Partly synced", failed: "Failed" };

const when = (date: Date) => new Date(date).toISOString().replace("T", " ").slice(0, 16) + " UTC";

function Run({ run }: Readonly<{ run: RunDoc }>) {
  const { counts } = run;
  return (
    <section aria-label="Last sync">
      <h4>Last sync</h4>
      <p>
        <span className={`ib-badge ib-badge--${STATUS_TONES[run.status]}`}>{STATUS_LABELS[run.status]}</span>{" "}
        {when(run.finishedAt)}
      </p>
      {run.message ? <p role="alert">{run.message}</p> : null}
      <p>
        {counts.created} created, {counts.updated} updated, {counts.linked} linked to existing customers, {counts.unchanged}{" "}
        unchanged, {counts.conflicts} {counts.conflicts === 1 ? "conflict" : "conflicts"}, {counts.failed} failed.
      </p>
      {run.conflicts.length > 0 ? (
        <table className="ib-table">
          <caption>Conflicts: your value was kept</caption>
          <thead>
            <tr>
              <th scope="col">Customer</th>
              <th scope="col">Field</th>
              <th scope="col">Your value</th>
              <th scope="col">Provider value</th>
            </tr>
          </thead>
          <tbody>
            {run.conflicts.map((conflict) => (
              <tr key={`${conflict.externalId}-${conflict.field}`}>
                <th scope="row" data-label="Customer">{conflict.customerName}</th>
                <td data-label="Field">{LABELS[conflict.field]}</td>
                <td data-label="Your value">{conflict.local || "(empty)"}</td>
                <td data-label="Provider value">{conflict.provider || "(empty)"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {run.errors.length > 0 ? (
        <table className="ib-table">
          <caption>Records that failed</caption>
          <thead>
            <tr>
              <th scope="col">Record</th>
              <th scope="col">Reason</th>
            </tr>
          </thead>
          <tbody>
            {run.errors.map((error) => (
              <tr key={error.externalId}>
                <th scope="row" data-label="Record">{error.name}</th>
                <td data-label="Reason">{error.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </section>
  );
}

/** What a provider offers before it is connected: a connect button, or why there is none. */
function Disconnected({ view, action, hidden }: Readonly<{ view: ProviderView; action: SyncPanelActions["connect"]; hidden: ReactNode }>) {
  if (!view.configured) {
    return (
      <p>
        {view.label} is not set up for this app. Ask the person who runs this app to add its client credentials, then come back.
      </p>
    );
  }
  return (
    <form action={action}>
      {hidden}
      <GlassButton type="submit">Connect {view.label}</GlassButton>
    </form>
  );
}

function Provider({ view, actions }: Readonly<{ view: ProviderView; actions: SyncPanelActions }>) {
  const { id, label } = view;
  const hidden = <input type="hidden" name="provider" value={id} />;
  return (
    <section aria-labelledby={`sync-${id}`}>
      <h3 id={`sync-${id}`}>{label}</h3>
      {view.connected ? (
        <>
          <p>
            <span className="ib-badge ib-badge--success">Connected</span>
          </p>
          <form action={actions.sync}>
            {hidden}
            <GlassButton type="submit">Sync now</GlassButton>
          </form>
          {view.run && view.run.status !== "succeeded" ? (
            <form action={actions.sync}>
              {hidden}
              <GlassButton type="submit">Retry sync</GlassButton>
            </form>
          ) : null}
          {view.run ? <Run run={view.run} /> : <p>No sync yet.</p>}
          <form action={actions.saveMapping}>
            {hidden}
            <fieldset>
              <legend>Field mapping</legend>
              {SYNC_FIELDS.map((field) => (
                <div key={field}>
                  <label htmlFor={`${id}-map-${field}`}>{LABELS[field]}</label>
                  <select id={`${id}-map-${field}`} name={`map-${field}`} defaultValue={view.mapping[field] ?? ""}>
                    <option value="">Not synced</option>
                    {Object.entries(view.fields).map(([key, name]) => (
                      <option key={key} value={key}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </fieldset>
            <GlassButton type="submit">Save mapping</GlassButton>
          </form>
          <form action={actions.disconnect}>
            {hidden}
            <GlassButton type="submit">Disconnect {label}</GlassButton>
          </form>
        </>
      ) : (
        <Disconnected view={view} action={actions.connect} hidden={hidden} />
      )}
    </section>
  );
}

/** Connect, map, sync, and review customers from Xero, QuickBooks Online and HubSpot. */
export function SyncPanel({ providers, actions, provider, notice, problem }: Readonly<SyncPanelProps>) {
  const about = providers.find((view) => view.id === provider);
  const problems = PROBLEMS(about?.label ?? "");
  let alert = false;
  let message: string | null = null;
  if (about && notice !== undefined && Object.hasOwn(NOTICES, notice)) {
    message = `${about.label} ${NOTICES[notice as SyncNotice]}`;
  } else if (about && problem !== undefined && Object.hasOwn(problems, problem)) {
    message = problems[problem as SyncProblem];
    alert = true;
  }
  return (
    <div>
      {message ? <p role={alert ? "alert" : "status"}>{message}</p> : null}
      <p>
        Customers are copied one way, from the provider into this app, when you choose Sync now. Nothing is sent back, and a
        record that was already synced is updated, never added twice. {CONFLICT_RULE}
      </p>
      {providers.map((view) => (
        <Provider key={view.id} view={view} actions={actions} />
      ))}
    </div>
  );
}
