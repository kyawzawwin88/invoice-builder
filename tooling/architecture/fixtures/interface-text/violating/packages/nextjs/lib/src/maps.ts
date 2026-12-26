export const STATUS_LABELS = { draft: "Draft", paid: "Paid" } as const;
export const statusText = { late: "Overdue by" } satisfies Record<string, string>;
export const EmailTitle = { sent: "Sent" };
export const toast_messages = { edit: ["Edit"] };
export const ERROR = { days: (count: number) => `${count} days left` };
export const PAGE_TITLES = { nested: { value: "Nested words" } };
export const FIELD_ERRORS = Object.freeze({ name: "Frozen words" });
export const config = { fieldLabel: { name: "Member words" } };
export function assign(view: { emptyMessage?: object }) { view.emptyMessage = { none: "Assigned words" }; }
export const MENU_LABEL = { label: "One label" };
