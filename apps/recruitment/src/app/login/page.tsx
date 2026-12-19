import { LoginPage } from "@invoice-builder/nextjs-auth/pages";
import { app } from "../../domains/timesheet-invoicing/entry";

export default function Page() {
  return <LoginPage appId={app.id} />;
}
