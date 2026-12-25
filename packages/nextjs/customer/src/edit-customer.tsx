"use client";

import { GlassButton, GlassDrawer, Toast, hasUnsavedChanges } from "@invoice-builder/nextjs-app-shell";
import { useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { useSearchParams } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import type { CustomerFormState } from "./actions";
import { CustomerForm } from "./form";
import { EDIT_TEXT } from "./messages/form";
import type { TaxIdCheck } from "./tax-id-status";
import type { FieldValues } from "./validation";

interface EditCustomerProps {
  action: (state: CustomerFormState, formData: FormData) => Promise<CustomerFormState>;
  customer: FieldValues;
  taxIdCheck: TaxIdCheck;
}

const BUTTON_ID = "edit-customer";

/** Keeps the open drawer in `?edit=1` without a server request. Back closes it. */
function writeEditing(editing: boolean) {
  const url = new URL(window.location.href);
  if (editing) {
    url.searchParams.set("edit", "1");
    window.history.pushState(null, "", url);
  } else {
    url.searchParams.delete("edit");
    window.history.replaceState(null, "", url);
  }
}

/** The Edit button and the drawer it opens over the customer page, with the customer's own fields only. */
export function EditCustomer({ action, customer, taxIdCheck }: Readonly<EditCustomerProps>) {
  const open = useSearchParams().get("edit") === "1";
  const content = useRef<HTMLDivElement>(null);
  const [saved, setSaved] = useState(false);
  const t = useMessages(EDIT_TEXT);

  const finish = useCallback(() => {
    writeEditing(false);
    setSaved(true);
  }, []);

  function edit() {
    setSaved(false);
    writeEditing(true);
  }

  function cancel() {
    const dirty = hasUnsavedChanges(content.current?.querySelector("form"), { ...customer });
    if (!dirty || window.confirm(t("discard"))) {
      writeEditing(false);
    }
  }

  return (
    <>
      <GlassButton type="button" id={BUTTON_ID} aria-haspopup="dialog" onClick={edit}>
        {t("edit")}
      </GlassButton>
      <GlassDrawer
        open={open}
        onClose={cancel}
        title={t("title")}
        returnFocus={() => document.getElementById(BUTTON_ID)}
      >
        <div ref={content}>
          <CustomerForm
            action={action}
            initial={customer}
            taxIdCheck={taxIdCheck}
            submitLabel={t("save")}
            onSaved={finish}
            onCancel={cancel}
          />
        </div>
      </GlassDrawer>
      {saved ? (
        <Toast tone="success" onDismiss={() => setSaved(false)}>
          {t("saved")}
        </Toast>
      ) : null}
    </>
  );
}
