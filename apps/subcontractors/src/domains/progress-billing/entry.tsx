import { getApp } from "@invoice-builder/nextjs-app-shell";

export const app = getApp("subcontractors");

export function EntryContent() {
  return (
    <>
      <h1>{app.name}</h1>
      <p>{app.useCase}</p>
    </>
  );
}
