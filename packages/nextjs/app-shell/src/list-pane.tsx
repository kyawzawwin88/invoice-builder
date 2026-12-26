"use client";

import { useMessages } from "./i18n/client";
import { LIST_DETAIL_MESSAGES } from "./messages/list-detail";
import { GlassButton } from "./glass-button";
import type { ListDetailProps } from "./list-detail-props";
import { RemovableItemMenu, type RemoveQuestion } from "./removable-item";

/**
 * A removal redirects to the page without a query. Next.js remounts a page whose query changes,
 * which would lose the open tab and the Undo message, so the query goes first.
 */
function clearQuery() {
  if (window.location.search) {
    window.history.replaceState(null, "", window.location.pathname);
  }
}

interface ItemListProps<T extends { id: string }>
  extends Pick<ListDetailProps<T>, "label" | "items" | "renderItem" | "itemActions" | "removeAction"> {
  selected?: T;
  onEdit: (item: T) => void;
  onRemove: (item: T) => void;
  confirmation: (item: T) => RemoveQuestion;
  beforeRemove: () => void;
}

function ItemList<T extends { id: string }>({
  label,
  items,
  renderItem,
  itemActions,
  removeAction,
  selected,
  onEdit,
  onRemove,
  confirmation,
  beforeRemove,
}: Readonly<ItemListProps<T>>) {
  const t = useMessages(LIST_DETAIL_MESSAGES);
  return (
    <ul aria-label={label}>
      {items.map((item) => (
        <li key={item.id}>
          <RemovableItemMenu
            items={[{ label: t("edit"), onSelect: () => onEdit(item) }, ...(itemActions?.(item) ?? [])]}
            removeAction={removeAction.bind(null, item.id)}
            onRemove={() => onRemove(item)}
            confirmation={() => confirmation(item)}
            beforeRemove={beforeRemove}
            trigger={
              <button
                type="button"
                className="ib-list-detail-item"
                aria-current={item === selected ? "true" : undefined}
              />
            }
          >
            {renderItem(item)}
          </RemovableItemMenu>
        </li>
      ))}
    </ul>
  );
}

type ListPaneProps<T extends { id: string }> = Pick<
  ListDetailProps<T>,
  "label" | "items" | "empty" | "newLabel" | "renderItem" | "itemActions" | "removeAction"
> & {
  selected?: T;
  select: (id: string | undefined) => void;
  onRemove: (item: T) => void;
  confirmation: (item: T) => RemoveQuestion;
};

/** The list side of `ListDetail`: its rows, their menus and the button for a new item. */
export function ListPane<T extends { id: string }>({
  empty,
  newLabel,
  select,
  ...list
}: Readonly<ListPaneProps<T>>) {
  return (
    <div className="ib-list-detail-list">
      {list.items.length === 0 ? (
        <p>{empty}</p>
      ) : (
        <>
          <GlassButton type="button" onClick={() => select(undefined)}>
            {newLabel}
          </GlassButton>
          <ItemList {...list} onEdit={(item) => select(item.id)} beforeRemove={clearQuery} />
        </>
      )}
    </div>
  );
}
