/**
 * For each app's test of its term: the app's own layout, customer list page and server action, over
 * a real database. Only the session and what Next.js supplies at run time are replaced.
 */
import { MongoMemoryServer } from "mongodb-memory-server";
import type { ReactElement, ReactNode } from "react";
import { vi } from "vitest";

type State = Readonly<{ warnings?: Readonly<Record<string, string | undefined>> }> | undefined;

/** The app's modules, imported only after the run-time replacements are in place. */
export interface TermedApp {
  layout: () => Promise<{ default: (props: Readonly<{ children: ReactNode }>) => ReactElement<{ term: "client" | "customer" }> }>;
  customersPage: () => Promise<{ default: unknown }>;
  actions: () => Promise<{ addCustomerInline: (state: undefined, formData: FormData) => Promise<State> }>;
}

function replaceRuntime() {
  const session = async () => ({ userId: "u1" });
  vi.doMock("@invoice-builder/nextjs-auth", () => ({ createAuth: () => ({ requireSession: session }) }));
  vi.doMock("@invoice-builder/nextjs-auth/actions", () => ({ selectApp: vi.fn() }));
  vi.doMock("@invoice-builder/nextjs-app-shell/i18n/server", () => ({ getLanguage: async () => "en" }));
  vi.doMock("next/navigation", () => ({
    redirect: vi.fn(),
    notFound: vi.fn(),
    usePathname: () => "/customers",
  }));
  vi.doMock("next/cache", () => ({ revalidatePath: vi.fn(), refresh: vi.fn() }));
  vi.doMock("next/font/google", () => ({ Montserrat: () => ({ variable: "" }), Noto_Sans_Myanmar: () => ({ variable: "" }) }));
}

function duplicateCustomer() {
  const data = new FormData();
  const fields = { name: "Acme", billingEmail: "ap@acme.test", line1: "1 Main St", country: "TH", defaultCurrency: "USD", defaultPaymentTerms: "30" };
  for (const [name, value] of Object.entries(fields)) {
    data.set(name, value);
  }
  return data;
}

/** What the people billed are called in the side menu, on the empty customer list and by a server action. */
export async function termShownBy(app: TermedApp) {
  replaceRuntime();
  const server = await MongoMemoryServer.create({ binary: { version: "7.0.48" } });
  vi.stubEnv("MONGODB_URI", server.getUri());
  try {
    const { render, screen, within, cleanup } = await import("@testing-library/react");
    const { LocaleProvider } = await import("@invoice-builder/nextjs-app-shell/i18n/client");
    const { default: RootLayout } = await app.layout();
    const { term } = RootLayout({ children: null }).props;
    const Page = (await app.customersPage()).default as (props: { searchParams: Promise<object> }) => Promise<ReactElement>;
    const page = await Page({ searchParams: Promise.resolve({}) });
    render(<LocaleProvider language="en" term={term}>{page}</LocaleProvider>);
    const menu = within(screen.getByRole("navigation", { name: "Workspace" })).getAllByRole("link")[0].textContent;
    const list = screen.getByRole("heading", { level: 2, name: /^No / }).textContent;
    cleanup();
    const { addCustomerInline } = await app.actions();
    await addCustomerInline(undefined, duplicateCustomer());
    const actionError = (await addCustomerInline(undefined, duplicateCustomer()))?.warnings?.name;
    return { menu, list, actionError };
  } finally {
    vi.unstubAllEnvs();
    await server.stop();
  }
}
