"use client";

import { RemovableItemMenu, RemovedToast } from "@invoice-builder/nextjs-app-shell";
import { translator } from "@invoice-builder/nextjs-app-shell/i18n";
import { useLocale, useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { TextFormState } from "./actions";
import { localizeMessage } from "./localize";
import { TAGS_TEXT } from "./messages/tags";
import { TEXT_ERRORS } from "./messages/text-errors";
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

/** Adds a tag, refreshing the page once it is saved; a removed tag is added again the same way. */
function useAddTag(addAction: TagsSectionProps["addAction"]) {
  const router = useRouter();
  const locale = useLocale();

  async function add(state: TextFormState, formData: FormData) {
    const result = await addAction(state, formData);
    if (result?.saved) {
      router.refresh();
    }
    return result;
  }

  async function restore(tag: string) {
    const formData = new FormData();
    formData.set("tag", tag);
    const error = (await add(undefined, formData))?.error;
    return error && localizeMessage(TEXT_ERRORS, error, locale);
  }

  return { add, restore };
}

/** The tag being removed, until it is gone from the list and its message is dismissed. */
function useRemovedTag(tags: readonly string[]) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [target, setTarget] = useState<string>();
  const removed = target !== undefined && !hasTag(tags, target) ? target : undefined;

  // The removed tag's button held the focus; keep keyboard users in this section.
  useEffect(() => {
    if (removed !== undefined) {
      heading.current?.focus();
    }
  }, [removed]);

  return { heading, removed, setTarget };
}

/** The customer's internal tags, each a menu to filter customers by it or remove it, and a form to add one. */
export function TagsSection({
  tags,
  suggestions,
  addAction,
  removeAction,
  removeConflict,
}: Readonly<TagsSectionProps>) {
  const locale = useLocale();
  const t = useMessages(TAGS_TEXT);
  const { add, restore } = useAddTag(addAction);
  const { heading, removed, setTarget } = useRemovedTag(tags);

  return (
    <section aria-labelledby="customer-tags">
      <h2 id="customer-tags" ref={heading} tabIndex={-1} className="ib-focus-target">
        {t("title")}
      </h2>
      <p>{t("internal")}</p>
      {removeConflict ? (
        <p role="alert">{translator(TEXT_ERRORS, locale)("conflict")}</p>
      ) : null}
      {tags.length === 0 ? (
        <p>{t("empty")}</p>
      ) : (
        <ul className="ib-tag-list" aria-label={t("title")}>
          {tags.map((tag) => (
            <li key={tag}>
              <RemovableItemMenu
                items={[{ label: t("filter"), href: `/customers?tag=${encodeURIComponent(tag)}` }]}
                removeAction={removeAction.bind(null, tag)}
                onRemove={() => setTarget(tag)}
                confirmation={() => ({ title: t("removeTitle", { tag }), description: t("removeDescription") })}
              >
                {tag}
              </RemovableItemMenu>
            </li>
          ))}
        </ul>
      )}
      <TextForm
        action={add}
        name="tag"
        label={t("add")}
        initial=""
        idPrefix="new-tag"
        submitLabel={t("add")}
        savedLabel={t("added")}
        suggestions={suggestions.filter((suggestion) => !hasTag(tags, suggestion))}
      />
      {removed !== undefined ? (
        <RemovedToast
          key={removed}
          name={t("tagName", { tag: removed })}
          restore={() => restore(removed)}
          onDone={() => setTarget(undefined)}
        />
      ) : null}
    </section>
  );
}
