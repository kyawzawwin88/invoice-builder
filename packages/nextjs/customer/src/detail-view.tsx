import {
  ConfirmSubmitButton,
  GlassButton,
  GlassTabs,
  type GlassTabItem,
} from "@invoice-builder/nextjs-app-shell";
import { translator, type Locale } from "@invoice-builder/nextjs-app-shell/i18n";
import type { CustomerFormState } from "./actions";
import { DetailsList } from "./detail-list";
import { EditCustomer } from "./edit-customer";
import { DETAIL_ACTIONS, DETAIL_TEXT } from "./messages/detail";
import type { TaxIdCheck } from "./tax-id-status";
import type { FieldValues } from "./validation";

interface CustomerDetailProps {
  /** The language and term of the request; the page reads them. */
  locale: Required<Locale>;
  customer: FieldValues;
  taxIdCheck: TaxIdCheck;
  archived: boolean;
  /** Set when an unarchive was refused because the plan's active customer limit was reached. */
  limitReached?: boolean;
  /** Set when a delete was refused because the customer has invoices. */
  deleteRefused?: boolean;
  editAction: (state: CustomerFormState, formData: FormData) => Promise<CustomerFormState>;
  archiveAction: () => Promise<void>;
  unarchiveAction: () => Promise<void>;
  /** Omitted when the customer has invoices, so no delete control is offered. */
  deleteAction?: () => Promise<void>;
  /** Tabs after Details; the route supplies their content so the domains stay independent. */
  tabs?: readonly GlassTabItem[];
  /** Id of the tab selected first; Details when absent. Later changes keep the open tab and its forms. */
  defaultTab?: string;
}

/** Refusal notices shown after an unarchive or delete was declined. */
function Notices({
  limitReached,
  deleteRefused,
  locale,
}: Readonly<Pick<CustomerDetailProps, "limitReached" | "deleteRefused" | "locale">>) {
  const t = translator(DETAIL_TEXT, locale);
  return (
    <>
      {limitReached ? <p role="alert">{t("limitReached")}</p> : null}
      {deleteRefused ? <p role="alert">{t("deleteRefused")}</p> : null}
    </>
  );
}

/** The edit drawer's button plus the archive, unarchive and delete controls. */
function Actions({
  customer,
  taxIdCheck,
  editAction,
  archived,
  archiveAction,
  unarchiveAction,
  deleteAction,
  locale,
}: Readonly<
  Pick<
    CustomerDetailProps,
    "locale" | "customer" | "taxIdCheck" | "editAction" | "archived" | "archiveAction" | "unarchiveAction" | "deleteAction"
  >
>) {
  const t = translator(DETAIL_ACTIONS, locale);
  return (
    <div className="ib-detail-actions">
      <EditCustomer action={editAction} customer={customer} taxIdCheck={taxIdCheck} />
      {archived ? (
        <form action={unarchiveAction}>
          <GlassButton type="submit" variant="glass" aria-label={t("unarchiveLabel")}>
            {t("unarchive")}
          </GlassButton>
        </form>
      ) : (
        <form action={archiveAction}>
          <ConfirmSubmitButton
            variant="glass"
            aria-label={t("archiveLabel")}
            confirmation={{
              title: t("archiveTitle", { name: customer.name }),
              description: t("archiveDescription"),
              confirmLabel: t("archive"),
            }}
          >
            {t("archive")}
          </ConfirmSubmitButton>
        </form>
      )}
      {deleteAction ? (
        <form action={deleteAction}>
          <ConfirmSubmitButton
            variant="danger"
            aria-label={t("deleteLabel")}
            confirmation={{
              title: t("deleteTitle", { name: customer.name }),
              description: t("deleteDescription"),
              confirmLabel: t("delete"),
              tone: "danger",
            }}
          >
            {t("delete")}
          </ConfirmSubmitButton>
        </form>
      ) : null}
    </div>
  );
}

/** Presentational customer detail: the saved fields, with a drawer to edit them. */
export function CustomerDetail({
  customer,
  taxIdCheck,
  archived,
  limitReached,
  deleteRefused,
  editAction,
  archiveAction,
  unarchiveAction,
  deleteAction,
  tabs = [],
  defaultTab,
  locale,
}: Readonly<CustomerDetailProps>) {
  const t = translator(DETAIL_TEXT, locale);
  return (
    <>
      <h1>{customer.name}</h1>
      <p>{t("status", { status: t(archived ? "archived" : "active") })}</p>
      <Notices locale={locale} limitReached={limitReached} deleteRefused={deleteRefused} />
      <Actions
        locale={locale}
        customer={customer}
        taxIdCheck={taxIdCheck}
        editAction={editAction}
        archived={archived}
        archiveAction={archiveAction}
        unarchiveAction={unarchiveAction}
        deleteAction={deleteAction}
      />
      <GlassTabs
        label={t("sections")}
        defaultTab={defaultTab}
        items={[
          {
            id: "details",
            label: t("details"),
            content: (
              <DetailsList customer={customer} taxIdCheck={taxIdCheck} locale={locale} />
            ),
          },
          ...tabs,
        ]}
      />
    </>
  );
}
