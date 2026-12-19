import { LoginPage } from "@invoice-builder/nextjs-auth/pages";
import { app } from "../../domains/progress-billing/entry";

export default function Page() {
  return <LoginPage appId={app.id} />;
}
