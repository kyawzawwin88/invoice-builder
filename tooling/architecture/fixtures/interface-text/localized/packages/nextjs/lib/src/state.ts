export const context = { region: "North region" };
export const STATUS_LABELS = { draft: "draft", paid: "statusPaid" };
export const PLAN_LABELS = { free: "Free", my: { free: "အခမဲ့" } };
export const PAGE_TEXT_KEYS = { title: PAGE_TEXT.en.title };
export const EMPTY_LABELS = EXISTING;

export const refused = (field: string) => ({ error: { key: `${field}Required` } });
export const tooLong = (field: string) => ({ error: { key: `${field}TooLong`, values: { max: 5 } } });

export function report(ui: Ui, t: (key: string) => string) {
  ui.setError(t("uploadFailed"));
  setStatus("saving");
  setQuery("Acme Ltd");
  toast({ tone: "success", text: t("saved") });
}

export let LATE_LABEL: string;
export const MORE_LABELS = { ...STATUS_LABELS, later: () => { return "" as string; } };
