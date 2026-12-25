"use client";

import { GlassButton, GlassDrawer, useConfirm, type ConfirmRequest } from "@invoice-builder/nextjs-app-shell";
import { translateStored, type Translate } from "@invoice-builder/nextjs-app-shell/i18n";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { startTransition, useActionState, useCallback, useState } from "react";
import type { SetupFormState } from "./actions";
import { AutopaySetupForm, type AutopaySetupFormProps } from "./autopay-setup-form";
import { AUTOPAY_MESSAGES } from "./messages/autopay";
import { NOTICE_MESSAGES } from "./messages/notices";
import type { AutopayStatus } from "./service";

interface AutopaySectionProps extends Pick<AutopaySetupFormProps, "enableAction"> {
  status: AutopayStatus;
  setupAction: () => Promise<SetupFormState>;
  /** Turns autopay on again with the saved payment method. */
  resumeAction: () => Promise<void>;
  disableAction: () => Promise<void>;
}

type AutopayText = Translate<typeof AUTOPAY_MESSAGES.en>;

function methodNote({ hasMethod, enabled }: AutopayStatus, t: AutopayText) {
  if (!hasMethod) {
    return t("noMethodNote");
  }
  return enabled ? t("enabledNote") : t("disabledNote");
}

function confirmations(t: AutopayText): Record<"on" | "off", ConfirmRequest> {
  return {
    on: { title: t("turnOnTitle"), description: t("turnOnDescription"), confirmLabel: t("turnOn") },
    off: { title: t("turnOffTitle"), description: t("turnOffDescription"), confirmLabel: t("turnOff"), tone: "danger" },
  };
}

/** Turning autopay on or off, after the user confirms; without a saved payment method there is nothing to turn on. */
function AutopaySwitch({ status, resumeAction, disableAction }: Readonly<Pick<AutopaySectionProps, "status" | "resumeAction" | "disableAction">>) {
  const { confirm, dialog } = useConfirm();
  const t = useMessages(AUTOPAY_MESSAGES);
  const requests = confirmations(t);
  if (!status.hasMethod) {
    return null;
  }
  return (
    <>
      {status.enabled ? (
        <button type="button" className="ib-text-button ib-text-button--danger" onClick={() => confirm(requests.off, () => startTransition(disableAction))}>
          {t("turnOff")}
        </button>
      ) : (
        <GlassButton type="button" variant="neutral" onClick={() => confirm(requests.on, () => startTransition(resumeAction))}>
          {t("turnOn")}
        </GlassButton>
      )}
      {dialog}
    </>
  );
}

/** Autopay status, the saved payment method and one row of actions. Saving a method opens in a drawer. */
export function AutopaySection({ status, setupAction, enableAction, ...actions }: Readonly<AutopaySectionProps>) {
  const t = useMessages(AUTOPAY_MESSAGES);
  const { language } = useLocale();
  const [setup, beginSetup, settingUp] = useActionState(setupAction, undefined);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const askProvider = () => startTransition(beginSetup);
  const setupLabel = status.hasMethod ? t("replace") : t("setUp");

  function openSetup() {
    setOpen(true);
    askProvider();
  }

  return (
    <section aria-labelledby="autopay" className="ib-card ib-panel">
      <div className="ib-panel__head">
        <h2 id="autopay">{t("heading")}</h2>
        <span className={`ib-badge ib-badge--${status.enabled ? "success" : "neutral"}`}>{status.enabled ? t("on") : t("off")}</span>
      </div>
      {status.notices.length > 0 ? (
        <ul aria-label={t("problems")}>
          {status.notices.map((notice) => (
            <li key={notice} role="alert">
              {translateStored(NOTICE_MESSAGES, language, notice)}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="ib-action-card">
        <div className="ib-action-card__text">
          <strong>{status.hasMethod ? t("methodSaved") : t("noMethod")}</strong>
          <p className="ib-action-card__note">{methodNote(status, t)}</p>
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
