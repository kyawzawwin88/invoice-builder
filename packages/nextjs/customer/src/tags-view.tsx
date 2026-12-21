import type { TextFormState } from "./actions";
import { hasTag } from "./notes-tags";
import { TextForm } from "./text-form";
import { GlassButton } from "@invoice-builder/nextjs-app-shell";

interface TagsSectionProps {
  tags: readonly string[];
  /** Tags already used on other customers, offered while typing. */
  suggestions: readonly string[];
  addAction: (state: TextFormState, formData: FormData) => Promise<TextFormState>;
  removeAction: (tag: string) => Promise<void>;
  /** Set when a removal was refused because the customer changed meanwhile. */
  removeConflict?: boolean;
}

/** Presentational: the customer's internal tags with remove controls, and a form to add one. */
export function TagsSection({
  tags,
  suggestions,
  addAction,
  removeAction,
  removeConflict,
}: Readonly<TagsSectionProps>) {
  return (
    <section aria-labelledby="customer-tags">
      <h2 id="customer-tags">Tags</h2>
      <p>Internal only. Tags never appear on invoices or emails.</p>
      {removeConflict ? (
        <p role="alert">The customer changed while you were editing. Try again.</p>
      ) : null}
      {tags.length === 0 ? (
        <p>No tags yet.</p>
      ) : (
        <ul>
          {tags.map((tag) => (
            <li key={tag}>
              <a href={`/customers?tag=${encodeURIComponent(tag)}`} className="ib-badge ib-badge--neutral">
                {tag}
              </a>
              <form action={removeAction.bind(null, tag)}>
                <GlassButton type="submit" variant="danger" aria-label={`Remove tag ${tag}`}>
                  Remove
                </GlassButton>
              </form>
            </li>
          ))}
        </ul>
      )}
      <TextForm
        action={addAction}
        name="tag"
        label="Add tag"
        initial=""
        idPrefix="new-tag"
        submitLabel="Add tag"
        savedLabel="Tag added"
        suggestions={suggestions.filter((suggestion) => !hasTag(tags, suggestion))}
      />
    </section>
  );
}
