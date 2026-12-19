import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { app, EntryContent } from "../domains/progress-billing/entry";

export default function Page() {
  return (
    <AppShell appId={app.id}>
      <EntryContent />
    </AppShell>
  );
}
