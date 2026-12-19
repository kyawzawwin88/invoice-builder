import { SelectAppPage } from "@invoice-builder/nextjs-auth/pages";
import { app } from "../../domains/recurring-invoicing/entry";

export default function Page() {
  return <SelectAppPage appId={app.id} />;
}
