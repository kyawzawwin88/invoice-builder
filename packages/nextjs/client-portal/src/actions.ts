import { translator, type Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
import { createAuth, type Auth } from "@invoice-builder/nextjs-auth";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { PORTAL_ERRORS, type PortalErrorKey } from "./messages/errors";
import { PORTAL_COOKIE, PORTAL_PATH, currentPortalSession, type GetPortalService } from "./session";

export type SendLinkState = { sent: string } | { error: string } | undefined;
export type PayFormState = { paid: true } | { error: string } | undefined;

/** A form field as text; a missing field or an uploaded file reads as empty. */
function formText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/** Actions of the workspace user (send, revoke) and of the portal visitor (pay, sign out). */
export function createPortalActions(getService: GetPortalService, auth: Pick<Auth, "requireSession"> = createAuth(), term: Term = "customer") {
  const errorText = async (key: PortalErrorKey) => translator(PORTAL_ERRORS, { language: await getLanguage(), term })(key);

  return {
    /** A workspace user emails one of their own customers a login link. */
    async sendPortalLink(customerId: string): Promise<SendLinkState> {
      const user = await auth.requireSession();
      const result = await (await getService()).sendLink(user.userId, customerId);
      if ("notFound" in result) {
        notFound();
      }
      return result.ok ? { sent: result.sentTo } : { error: await errorText(result.error) };
    },

    /** A workspace user revokes one of their own links. */
    async revokePortalLink(customerId: string, linkId: string): Promise<void> {
      const user = await auth.requireSession();
      await (await getService()).revokeLink(user.userId, linkId);
      redirect(`/customers/${customerId}`);
    },

    /** The portal visitor pays one open invoice of their own customer. The invoice id is checked against that customer. */
    async payPortalInvoice(invoiceId: string, _state: PayFormState, formData: FormData): Promise<PayFormState> {
      const service = await getService();
      const session = await currentPortalSession(getService);
      if (!session) {
        redirect(PORTAL_PATH);
      }
      const result = await service.pay(session, invoiceId, formText(formData, "setupToken"));
      if (result.ok) {
        return { paid: true };
      }
      if ("notFound" in result) {
        notFound();
      }
      return { error: await errorText(result.error) };
    },

    async signOutOfPortal(): Promise<void> {
      const store = await cookies();
      const token = store.get(PORTAL_COOKIE)?.value;
      if (token) {
        await (await getService()).endSession(token);
      }
      store.delete(PORTAL_COOKIE);
      redirect(PORTAL_PATH);
    },
  };
}

export type PortalActions = ReturnType<typeof createPortalActions>;
