import type { ReactNode } from "react";
import { RootDocument } from "@invoice-builder/nextjs-app-shell/root-document";
import { appMetadata } from "@invoice-builder/nextjs-app-shell/metadata";
import "@invoice-builder/nextjs-app-shell/styles.css";
import { app } from "../domains/multi-currency-billing/entry";
import { term } from "./term";

export const generateMetadata = () => appMetadata(app.id);

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <RootDocument term={term}>{children}</RootDocument>;
}
