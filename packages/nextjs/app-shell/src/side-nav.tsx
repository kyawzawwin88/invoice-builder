"use client";

import { useMessages } from "./i18n/client";
import { NAV_MESSAGES } from "./messages/nav";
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

const ITEMS = [
  { section: "customers", message: "people", href: "/customers" },
  { section: "invoices", message: "invoices", href: "/invoices" },
] as const;

/** Left navigation for authenticated pages: the app's term for who it bills and Invoice at the top, the Language and Theme toggles and Logout (with the default avatar) pinned at the bottom, toggles first. */
export function SideNav({ current, signOut }: Readonly<SideNavProps>) {
  const t = useMessages(NAV_MESSAGES);
  return (
    <nav className="ib-sidenav" aria-label={t("workspace")}>
      <ul className="ib-sidenav-list">
        {ITEMS.map((item) => (
          <li key={item.section}>
            <GlassButton block href={item.href} current={item.section === current}>
              {t(item.message)}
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
          {t("logout")}
        </GlassButton>
      </form>
    </nav>
  );
}
