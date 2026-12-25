"use client";

import { useMessages } from "./i18n/client";
import { CONFIRM_MESSAGES } from "./messages/confirm-dialog";
import { useState, type ReactNode } from "react";
import { GlassButton, type GlassButtonProps } from "./glass-button";
import {
  AlertDialog,
  AlertDialogActions,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "./liqui/alert-dialog";
import { Button } from "./liqui/button";

export interface ConfirmRequest {
  /** Names the action and its target, such as `Remove tag VIP?`. */
  title: string;
  /** What happens next, and to whom. */
  description?: ReactNode;
  /** The action in the confirm button, such as `Remove`. */
  confirmLabel: string;
  /** `danger` for an action that removes something. */
  tone?: "accent" | "danger";
}

interface Pending {
  request: ConfirmRequest;
  run: () => void;
}

/**
 * Asks before an action runs, in the default liqui Alert Dialog. `confirm(request, run)` opens it; `run` is called
 * once, only when the user confirms. Cancel and Escape close it and run nothing. Render `dialog` once, anywhere.
 */
export function useConfirm() {
  const t = useMessages(CONFIRM_MESSAGES);
  const [pending, setPending] = useState<Pending>();
  const [open, setOpen] = useState(false);

  const confirm = (request: ConfirmRequest, run: () => void) => {
    setPending({ request, run });
    setOpen(true);
  };

  const dialog = pending ? (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogContent>
        <AlertDialogTitle>{pending.request.title}</AlertDialogTitle>
        {pending.request.description ? (
          <AlertDialogDescription>{pending.request.description}</AlertDialogDescription>
        ) : null}
        <AlertDialogActions>
          <AlertDialogClose nativeButton={false} render={<Button />}>
            {t("cancel")}
          </AlertDialogClose>
          <Button
            type="button"
            variant={pending.request.tone ?? "accent"}
            onClick={() => {
              setOpen(false);
              pending.run();
            }}
          >
            {pending.request.confirmLabel}
          </Button>
        </AlertDialogActions>
      </AlertDialogContent>
    </AlertDialog>
  ) : null;

  return { confirm, dialog };
}

export type ConfirmSubmitButtonProps = Omit<Extract<GlassButtonProps, { href?: never }>, "type" | "onClick" | "children"> & {
  /** The question asked before the form around the button is submitted. */
  confirmation: ConfirmRequest;
  children: ReactNode;
};

/** A submit button that asks first: its form is submitted, once, only after the user confirms. */
export function ConfirmSubmitButton({ confirmation, variant = "accent", ...button }: Readonly<ConfirmSubmitButtonProps>) {
  const { confirm, dialog } = useConfirm();
  return (
    <>
      <GlassButton
        {...button}
        variant={variant}
        type="button"
        onClick={(event) => {
          const form = event.currentTarget.closest("form");
          confirm(confirmation, () => form?.requestSubmit());
        }}
      />
      {dialog}
    </>
  );
}
