"use client";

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
  return (
    <GlassMenu {...menu} disabled={pending} items={[...items, { label: "Remove", variant: "danger", onSelect: onRemove }]} />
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

  function ask() {
    confirm({ ...confirmation(), confirmLabel: "Remove", tone: "danger" }, () => {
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
      {name} was not put back: {error}
    </Toast>
  ) : (
    // No second Undo while the first one runs: it would add the item twice.
    <Toast tone="success" onDismiss={onDone} action={undo && !undoing ? { label: "Undo", onClick: undo } : undefined}>
      {name} removed.
    </Toast>
  );
}
