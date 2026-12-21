"use client";

import { GlassMenu, Toast } from "@invoice-builder/nextjs-app-shell";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import type { TextFormState } from "./actions";
import { hasTag } from "./notes-tags";
import { TextForm } from "./text-form";

interface TagsSectionProps {
  tags: readonly string[];
  /** Tags already used on other customers, offered while typing. */
  suggestions: readonly string[];
  addAction: (state: TextFormState, formData: FormData) => Promise<TextFormState>;
  removeAction: (tag: string) => Promise<void>;
  /** Set when a removal was refused because the customer changed meanwhile. */
  removeConflict?: boolean;
}

interface TagMenuProps {
  tag: string;
  /** Submits the form around this menu, which removes the tag. */
  onRemove: () => void;
}

function TagMenu({ tag, onRemove }: Readonly<TagMenuProps>) {
  const { pending } = useFormStatus();
  return (
    <GlassMenu
      disabled={pending}
      items={[
        { label: "Filter customers", href: `/customers?tag=${encodeURIComponent(tag)}` },
        { label: "Remove", variant: "danger", onSelect: onRemove },
      ]}
    >
      {tag}
    </GlassMenu>
  );
}

/** A real form, so the server action's redirect keeps the open tab and this section's state. */
function TagForm({ tag, removeAction, onRemove }: Readonly<TagMenuProps & Pick<TagsSectionProps, "removeAction">>) {
  const form = useRef<HTMLFormElement>(null);
  return (
    <form ref={form} action={removeAction.bind(null, tag)} onSubmit={onRemove}>
      <TagMenu tag={tag} onRemove={() => form.current?.requestSubmit()} />
    </form>
  );
}

/** Confirms a removal once the tag has left the customer, and puts it back on Undo. */
function RemovalToast({ tag, addAction, onDone }: Readonly<{ tag: string; addAction: TagsSectionProps["addAction"]; onDone: () => void }>) {
  const [error, setError] = useState<string>();
  const [, startUndoing] = useTransition();

  function undo() {
    const formData = new FormData();
    formData.set("tag", tag);
    startUndoing(async () => {
      const result = await addAction(undefined, formData);
      if (result?.error) {
        setError(result.error);
      } else {
        onDone();
      }
    });
  }

  return error ? (
    <Toast key="error" tone="error" onDismiss={onDone}>
      {tag} was not put back: {error}. Add it again on the Tags tab.
    </Toast>
  ) : (
    <Toast tone="success" onDismiss={onDone} action={{ label: "Undo", onClick: undo }}>
      Tag {tag} removed.
    </Toast>
  );
}

/** The customer's internal tags, each a menu to filter customers by it or remove it, and a form to add one. */
export function TagsSection({
  tags,
  suggestions,
  addAction,
  removeAction,
  removeConflict,
}: Readonly<TagsSectionProps>) {
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const [target, setTarget] = useState<string>();
  const removed = target !== undefined && !hasTag(tags, target) ? target : undefined;

  async function add(state: TextFormState, formData: FormData) {
    const result = await addAction(state, formData);
    if (result?.saved) {
      router.refresh();
    }
    return result;
  }

  // The removed tag's button held the focus; keep keyboard users in this section.
  useEffect(() => {
    if (removed !== undefined) {
      heading.current?.focus();
    }
  }, [removed]);

  return (
    <section aria-labelledby="customer-tags">
      <h2 id="customer-tags" ref={heading} tabIndex={-1} className="ib-focus-target">
        Tags
      </h2>
      <p>Internal only. Tags never appear on invoices or emails.</p>
      {removeConflict ? (
        <p role="alert">The customer changed while you were editing. Try again.</p>
      ) : null}
      {tags.length === 0 ? (
        <p>No tags yet.</p>
      ) : (
        <ul className="ib-tag-list" aria-label="Tags">
          {tags.map((tag) => (
            <li key={tag}>
              <TagForm tag={tag} removeAction={removeAction} onRemove={() => setTarget(tag)} />
            </li>
          ))}
        </ul>
      )}
      <TextForm
        action={add}
        name="tag"
        label="Add tag"
        initial=""
        idPrefix="new-tag"
        submitLabel="Add tag"
        savedLabel="Tag added"
        suggestions={suggestions.filter((suggestion) => !hasTag(tags, suggestion))}
      />
      {removed !== undefined ? (
        <RemovalToast key={removed} tag={removed} addAction={add} onDone={() => setTarget(undefined)} />
      ) : null}
    </section>
  );
}
