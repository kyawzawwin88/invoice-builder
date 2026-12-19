import { RegisterPage } from "@invoice-builder/nextjs-auth/pages";
import { app } from "../../domains/multi-currency-billing/entry";

export default function Page() {
  return <RegisterPage appId={app.id} />;
}
