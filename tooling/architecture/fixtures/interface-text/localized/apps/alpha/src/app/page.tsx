import { useMessages } from "@invoice-builder/nextjs-app-shell/i18n/client";

export function Page({ busy, count }: Readonly<{ busy: boolean; count: number }>) {
  const t = useMessages(PAGE_TEXT);
  return (
    <section aria-label={t("list")} className="ib-page">
      <h1>Invoice Builder</h1>
      <input placeholder={t("search")} title={busy ? t("wait") : t("found", { count })} />
      <p>{busy && t("loading")}</p>
      <p>{count === 0 ? "—" : count}</p>
      {count > 0 ? <output data-state="ready">{`${count}`}</output> : null}
    </section>
  );
}
