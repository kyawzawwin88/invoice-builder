"use client";

import { GlassButton, Toast } from "@invoice-builder/nextjs-app-shell";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import type { PdfState } from "./pdf-action";
import type { PdfView } from "./pdf-service";

const POLL_MS = 3000;

const BADGES: Record<PdfView["status"], { label: string; tone: "neutral" | "success" | "critical" }> = {
  none: { label: "Not generated", tone: "neutral" },
  pending: { label: "Pending", tone: "neutral" },
  ready: { label: "Ready", tone: "success" },
  failed: { label: "Failed", tone: "critical" },
};

function statusLine({ status, message }: PdfView): string {
  if (status === "pending") {
    return "Generating the PDF. This page updates when it is ready.";
  }
  if (status === "failed") {
    return `${message} Press Retry PDF to try again.`;
  }
  return status === "ready" ? "The PDF can be downloaded." : "No PDF of this invoice has been generated.";
}

interface PdfCardProps {
  view: PdfView;
  formAction: () => void;
  busy: boolean;
  downloadHref: string;
}

function PdfCard({ view, formAction, busy, downloadHref }: Readonly<PdfCardProps>) {
  const badge = BADGES[view.status];
  const requestable = view.status === "none" || view.status === "failed";
  return (
    <section aria-labelledby="invoice-pdf">
      <h2 id="invoice-pdf">PDF</h2>
      <div className="ib-card ib-action-card">
        <div className="ib-action-card__text">
          <span className={`ib-badge ib-badge--${badge.tone}`}>{badge.label}</span>{" "}
          <span role="status">{statusLine(view)}</span>
        </div>
        <div className="ib-action-card__actions">
          {view.status === "ready" ? <GlassButton href={downloadHref}>Download PDF</GlassButton> : null}
          {requestable ? (
            <form action={formAction}>
              <GlassButton type="submit" variant="glass" disabled={busy} aria-busy={busy}>
                {view.status === "failed" ? "Retry PDF" : "Generate PDF"}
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
