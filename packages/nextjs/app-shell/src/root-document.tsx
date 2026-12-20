import { Montserrat } from "next/font/google";
import type { ReactNode } from "react";

const montserrat = Montserrat({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-montserrat",
});

/** Shared <html>/<body> for every app's root layout; loads Montserrat once (DESIGN.md Typography). */
export function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={montserrat.variable} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
