import { createCustomerDetailPages } from "./pages-customer-detail";
import { createCustomerIntakePages } from "./pages-customer-intake";
import { createCustomerListPage } from "./pages-customer-list";
import type { PageContext } from "./page-context";

/** The customer pages: list, import, sync, create, detail and edit. */
export function createCustomerPages(context: PageContext) {
  return {
    ...createCustomerListPage(context),
    ...createCustomerIntakePages(context),
    ...createCustomerDetailPages(context),
  };
}
