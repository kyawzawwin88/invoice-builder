"use client";

import { useMessages } from "./i18n/client";
import { REMOVABLE_MESSAGES } from "./messages/removable-item";
import { useRef, useState, useTransition, type ReactElement, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useConfirm, type ConfirmRequest } from "./confirm-dialog";
import { GlassMenu, type GlassMenuItem } from "./glass-menu";
import { Toast } from "./toast";

/** The title and explanation of the removal dialog; the menu supplies the Remove button. */
export type RemoveQuestion = Pick<ConfirmRequest, "title" | "description">;

export interface RemovableItemMenuProps {
  /** Text of the item; clicking it opens the menu. */
  children: ReactNode;
  /** What else the menu offers, listed before **Remove**. */
  items: readonly GlassMenuItem[];
  /** The server action that removes the item. */
  removeAction: () => Promise<void>;
  /** Called when a removal is sent. */
  onRemove: () => void;
  /** Asked before the removal, in the Alert Dialog; it runs when the user presses Remove. */
  confirmation: () => RemoveQuestion;
  /** Called once the user confirms, just before the removal is sent. */
  beforeRemove?: () => void;
  /** The button to open the menu from, instead of the small liqui Button. */
  trigger?: ReactElement;
}

function ItemMenu({ items, onRemove, ...menu }: Readonly<Omit<RemovableItemMenuProps, "removeAction" | "confirmation" | "beforeRemove">>) {
  const { pending } = useFormStatus();
  const t = useMessages(REMOVABLE_MESSAGES);
  return (
    <GlassMenu {...menu} disabled={pending} items={[...items, { label: t("remove"), variant: "danger", onSelect: onRemove }]} />
  );
}

/**
 * An item that opens a menu ending in **Remove**. Remove asks first; the removal is a real form, so the server action's
 * redirect keeps the open tab and the state of the section around it.
 */
export function RemovableItemMenu({
  removeAction,
  onRemove,
  confirmation,
  beforeRemove,
  ...menu
}: Readonly<RemovableItemMenuProps>) {
  const form = useRef<HTMLFormElement>(null);
  const { confirm, dialog } = useConfirm();
  const t = useMessages(REMOVABLE_MESSAGES);

  function ask() {
    confirm({ ...confirmation(), confirmLabel: t("remove"), tone: "danger" }, () => {
      beforeRemove?.();
      form.current?.requestSubmit();
    });
  }

  return (
    <>
      <form ref={form} action={removeAction} onSubmit={onRemove}>
        <ItemMenu {...menu} onRemove={ask} />
      </form>
      {dialog}
    </>
  );
}

export interface RemovedToastProps {
  /** What was removed, such as `Tag VIP`. */
  name: string;
  /** Adds the item again; resolves to the error when that fails. Without it there is no Undo. */
  restore?: () => Promise<string | undefined>;
  onDone: () => void;
}

/** Confirms a removal and, given `restore`, puts the item back on Undo. Render it once the item has left the page. */
export function RemovedToast({ name, restore, onDone }: Readonly<RemovedToastProps>) {
  const [error, setError] = useState<string>();
  const [undoing, startUndoing] = useTransition();
  const t = useMessages(REMOVABLE_MESSAGES);

  const undo =
    restore &&
    (() =>
      startUndoing(async () => {
        const failure = await restore();
        if (failure) {
          setError(failure);
        } else {
          onDone();
        }
      }));

  return error ? (
    <Toast key="error" tone="error" onDismiss={onDone}>
      {t("notPutBack", { name, error })}
    </Toast>
  ) : (
    // No second Undo while the first one runs: it would add the item twice.
    <Toast tone="success" onDismiss={onDone} action={undo && !undoing ? { label: t("undo"), onClick: undo } : undefined}>
      {t("removed", { name })}
    </Toast>
  );
}
