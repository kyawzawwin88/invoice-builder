export const metadata = { title: "Customers" };

export function Page({ busy, count }: Readonly<{ busy: boolean; count: number }>) {
  return (
    <section aria-label="Customer list">
      <h1>Customers</h1>
      <input placeholder="Search" title={busy ? "Please wait" : `${count} found`} />
      <x-image src="/logo.svg" alt="Company logo" />
      <x-field label={"Name"} description={busy ? "Saving" : undefined} submitLabel="Save" />
      <p>{busy ? "Loading" : null}</p>
      <p>{`${count} invoices`}</p>
    </section>
  );
}
