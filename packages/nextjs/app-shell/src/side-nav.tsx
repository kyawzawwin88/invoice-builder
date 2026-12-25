import { DefaultAvatar } from "./default-avatar";
import { GlassButton } from "./glass-button";
import { LanguageToggle } from "./language-toggle";
import { ThemeToggle } from "./theme-toggle";

export type NavSection = "customers" | "invoices";

export interface SideNavProps {
  /** The section the current page belongs to; its item is marked as the current page. */
  current?: NavSection;
  /** The app's own `"use server"` sign-out action: the form must receive a server action. */
  signOut: () => Promise<void>;
}

const ITEMS: ReadonlyArray<{ section: NavSection; label: string; href: string }> = [
  { section: "customers", label: "Customer", href: "/customers" },
  { section: "invoices", label: "Invoice", href: "/invoices" },
];

/** Left navigation for authenticated pages: Customer and Invoice at the top, the Language and Theme toggles and Logout (with the default avatar) pinned at the bottom, toggles first. */
export function SideNav({ current, signOut }: Readonly<SideNavProps>) {
  return (
    <nav className="ib-sidenav" aria-label="Workspace">
      <ul className="ib-sidenav-list">
        {ITEMS.map((item) => (
          <li key={item.section}>
            <GlassButton block href={item.href} current={item.section === current}>
              {item.label}
            </GlassButton>
          </li>
        ))}
      </ul>
      <div className="ib-sidenav-theme">
        <LanguageToggle />
        <ThemeToggle />
      </div>
      <form className="ib-sidenav-logout" action={signOut}>
        <GlassButton block type="submit" variant="glass">
          <DefaultAvatar />
          Logout
        </GlassButton>
      </form>
    </nav>
  );
}
