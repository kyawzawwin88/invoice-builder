import { getApp } from "@invoice-builder/nextjs-app-shell";

export const app = getApp("b2b-services");

export function EntryContent() {
  return (
    <>
      <h1>{app.name}</h1>
      <p>{app.useCase}</p>
    </>
  );
}
