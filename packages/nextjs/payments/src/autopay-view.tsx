"use client";

import { GlassButton, GlassDrawer } from "@invoice-builder/nextjs-app-shell";
import { startTransition, useActionState, useCallback, useState, type FormEvent } from "react";
import type { SetupFormState } from "./actions";
import { AutopaySetupForm, type AutopaySetupFormProps } from "./autopay-setup-form";
import type { AutopayStatus } from "./service";

interface AutopaySectionProps extends Pick<AutopaySetupFormProps, "enableAction"> {
  status: AutopayStatus;
  setupAction: () => Promise<SetupFormState>;
  /** Turns autopay on again with the saved payment method. */
  resumeAction: () => Promise<void>;
  disableAction: () => Promise<void>;
}

const TURN_ON = "Turn on autopay? Recurring invoices that are already due will be charged too.";
const TURN_OFF = "Turn off autopay? Recurring invoices for this customer will no longer be charged automatically.";

function confirmFirst(question: string) {
  return (event: FormEvent) => {
    if (!window.confirm(question)) {
      event.preventDefault();
    }
  };
}

function methodNote({ hasMethod, enabled }: AutopayStatus) {
  if (!hasMethod) {
    return "Save one to charge this customer's recurring invoices automatically.";
  }
  return enabled
    ? "Recurring invoices are charged to it when they fall due."
    : "Nothing is charged to it while autopay is off.";
}

/** Turning autopay on or off; without a saved payment method there is nothing to turn on. */
function AutopaySwitch({ status, resumeAction, disableAction }: Readonly<Pick<AutopaySectionProps, "status" | "resumeAction" | "disableAction">>) {
  if (!status.hasMethod) {
    return null;
  }
  return status.enabled ? (
    <form action={disableAction} onSubmit={confirmFirst(TURN_OFF)}>
      <button type="submit" className="ib-text-button ib-text-button--danger">
        Turn off autopay
      </button>
    </form>
  ) : (
    <form action={resumeAction} onSubmit={confirmFirst(TURN_ON)}>
      <GlassButton type="submit" variant="neutral">
        Turn on autopay
      </GlassButton>
    </form>
  );
}

/** Autopay status, the saved payment method and one row of actions. Saving a method opens in a drawer. */
export function AutopaySection({ status, setupAction, enableAction, ...actions }: Readonly<AutopaySectionProps>) {
  const [setup, beginSetup, settingUp] = useActionState(setupAction, undefined);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const askProvider = () => startTransition(beginSetup);
  const setupLabel = status.hasMethod ? "Replace payment method" : "Set up payment method";

  function openSetup() {
    setOpen(true);
    askProvider();
  }

  return (
    <section aria-labelledby="autopay" className="ib-card ib-panel">
      <div className="ib-panel__head">
        <h2 id="autopay">Autopay</h2>
        <span className={`ib-badge ib-badge--${status.enabled ? "success" : "neutral"}`}>{status.enabled ? "On" : "Off"}</span>
      </div>
      {status.notices.length > 0 ? (
        <ul aria-label="Autopay problems">
          {status.notices.map((notice) => (
            <li key={notice} role="alert">
              {notice}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="ib-action-card">
        <div className="ib-action-card__text">
          <strong>{status.hasMethod ? "Payment method saved" : "No payment method"}</strong>
          <p className="ib-action-card__note">{methodNote(status)}</p>
        </div>
        <div className="ib-action-card__actions">
          <AutopaySwitch status={status} {...actions} />
          <GlassButton type="button" onClick={openSetup}>
            {setupLabel}
          </GlassButton>
        </div>
      </div>
      <GlassDrawer open={open} onClose={close} title={setupLabel}>
        <AutopaySetupForm setup={setup} settingUp={settingUp} onRetry={askProvider} enableAction={enableAction} onSaved={close} />
      </GlassDrawer>
    </section>
  );
}
