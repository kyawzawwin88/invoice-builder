import { SelectAppPage } from "@invoice-builder/nextjs-auth/pages";
import { app } from "../../domains/multi-currency-billing/entry";

export default function Page() {
  return <SelectAppPage appId={app.id} />;
}
