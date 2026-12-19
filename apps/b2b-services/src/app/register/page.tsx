import { RegisterPage } from "@invoice-builder/nextjs-auth/pages";
import { app } from "../../domains/milestone-billing/entry";

export default function Page() {
  return <RegisterPage appId={app.id} />;
}
