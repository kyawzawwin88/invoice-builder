import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RootDocument } from "@invoice-builder/nextjs-app-shell/root-document";
import "@invoice-builder/nextjs-app-shell/styles.css";
import { app } from "../domains/multi-currency-billing/entry";
import { term } from "./term";

export const metadata: Metadata = {
  title: `${app.name} | Invoice Builder`,
  description: app.useCase,
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <RootDocument term={term}>{children}</RootDocument>;
}
