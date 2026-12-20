import { GlassButton } from "./glass-button";

export type NavSection = "customers" | "invoices";

export interface SideNavProps {
  /** The section the current page belongs to; its item is marked as the current page. */
  current?: NavSection;
  /** The app's own `"use server"` sign-out action: the form must receive a server action. */
  signOut: () => Promise<void>;
}

const ITEMS: ReadonlyArray<{ section: NavSection; label: string; href: string }> = [
  { section: "customers", label: "Customer", href: "/customers" },
  { section: "invoices", label: "Invoice", href: "/invoices/new" },
];

/** Left navigation for authenticated pages: Customer, Invoice, and Logout. */
export function SideNav({ current, signOut }: Readonly<SideNavProps>) {
  return (
    <nav className="ib-sidenav" aria-label="Workspace">
      <ul className="ib-sidenav-list">
        {ITEMS.map((item) => (
          <li key={item.section}>
            <GlassButton href={item.href} current={item.section === current}>
              {item.label}
            </GlassButton>
          </li>
        ))}
        <li>
          <form action={signOut}>
            <GlassButton type="submit">Logout</GlassButton>
          </form>
        </li>
      </ul>
    </nav>
  );
}
