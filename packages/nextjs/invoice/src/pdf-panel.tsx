"use client";

import { GlassButton, Toast } from "@invoice-builder/nextjs-app-shell";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import type { PdfState } from "./pdf-action";
import type { PdfView } from "./pdf-service";
import { translateStored } from "@invoice-builder/nextjs-app-shell/i18n";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { PDF_MESSAGES } from "./messages/pdf";
import { PDF_FAILURES } from "./messages/pdf-failures";

const POLL_MS = 3000;

const TONES: Record<PdfView["status"], "neutral" | "success" | "critical"> = {
  none: "neutral",
  pending: "neutral",
  ready: "success",
  failed: "critical",
};

/** The job's state in one sentence; a failure says why, in the stored words translated. */
function useStatusLine({ status, message }: PdfView): string {
  const t = useMessages(PDF_MESSAGES);
  const { language } = useLocale();
  if (status === "failed") {
    return t("failedText", { message: translateStored(PDF_FAILURES, language, message ?? "") });
  }
  return t(`${status}Text`);
}

interface PdfCardProps {
  view: PdfView;
  formAction: () => void;
  busy: boolean;
  downloadHref: string;
}

function PdfCard({ view, formAction, busy, downloadHref }: Readonly<PdfCardProps>) {
  const t = useMessages(PDF_MESSAGES);
  const line = useStatusLine(view);
  const requestable = view.status === "none" || view.status === "failed";
  return (
    <section aria-labelledby="invoice-pdf">
      <h2 id="invoice-pdf">{t("title")}</h2>
      <div className="ib-card ib-action-card">
        <div className="ib-action-card__text">
          <span className={`ib-badge ib-badge--${TONES[view.status]}`}>{t(view.status)}</span>{" "}
          <span role="status">{line}</span>
        </div>
        <div className="ib-action-card__actions">
          {view.status === "ready" ? <GlassButton href={downloadHref}>{t("download")}</GlassButton> : null}
          {requestable ? (
            <form action={formAction}>
              <GlassButton type="submit" variant="glass" disabled={busy} aria-busy={busy}>
                {view.status === "failed" ? t("retry") : t("generate")}
              </GlassButton>
            </form>
          ) : null}
        </div>
      </div>
    </section>
  );
}

interface InvoicePdfProps {
  /** Null on an invoice that cannot have a PDF. */
  view: PdfView | null;
  action: () => Promise<PdfState>;
  downloadHref: string;
}

/**
 * The invoice's PDF: its state, and generate, retry and download. Keep it mounted on every invoice,
 * so a refusal is still shown when the refreshed page no longer offers the action. The page refreshes
 * itself while the job is pending.
 */
export function InvoicePdf({ view, action, downloadHref }: Readonly<InvoicePdfProps>) {
  const router = useRouter();
  const [state, formAction, busy] = useActionState<PdfState>(() => action(), undefined);
  const [dismissed, setDismissed] = useState<PdfState>();
  const pending = view?.status === "pending";

  useEffect(() => {
    if (!pending) {
      return;
    }
    const timer = setInterval(() => router.refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [pending, router]);

  return (
    <>
      {view ? <PdfCard view={view} formAction={formAction} busy={busy} downloadHref={downloadHref} /> : null}
      {state && state !== dismissed ? (
        <Toast tone="error" onDismiss={() => setDismissed(state)}>
          {state.error}
        </Toast>
      ) : null}
    </>
  );
}
