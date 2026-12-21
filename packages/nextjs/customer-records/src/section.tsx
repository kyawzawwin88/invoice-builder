import { createAuth } from "@invoice-builder/nextjs-auth";
import type { RecordFormState } from "./actions";
import type { CustomerRecord, RecordKind, RecordValues } from "./definition";
import { RecordForm, type ReferenceOption } from "./record-form";
import type { RecordService } from "./service";
import { ConfirmSubmitButton } from "@invoice-builder/nextjs-app-shell";

interface RecordsSectionProps {
  customerId: string;
  kinds: readonly RecordKind[];
  getService: () => Promise<RecordService>;
  saveAction: (customerId: string, kind: string, state: RecordFormState, formData: FormData) => Promise<RecordFormState>;
  removeAction: (customerId: string, kind: string, recordId: string) => Promise<void>;
}

/** A record's title: the value of its first field. */
function titleOf(record: CustomerRecord): string {
  return Object.values(record.values)[0];
}

/** One line of a record: its field values in definition order, with a referenced record shown by its title. */
function summary(kind: RecordKind, record: CustomerRecord, byId: ReadonlyMap<string, CustomerRecord>): string {
  return kind.fields
    .filter((field) => record.values[field.name] !== "")
    .map((field) => {
      const value = record.values[field.name];
      const target = field.type === "reference" ? byId.get(value) : undefined;
      return `${field.label}: ${target ? titleOf(target) : value}`;
    })
    .join(" · ");
}

function emptyValues(kind: RecordKind): RecordValues {
  return Object.fromEntries(kind.fields.map((field) => [field.name, field.type === "select" ? field.options[0] : ""]));
}

/** The customer's records of every kind the app tracks, with edit, remove and add controls. */
export async function RecordsSection({ customerId, kinds, getService, saveAction, removeAction }: Readonly<RecordsSectionProps>) {
  const user = await createAuth().requireSession();
  const records = await (await getService()).list(user.userId, customerId);
  if (!records) {
    return null;
  }
  const byId = new Map(Object.values(records).flat().map((record) => [record.id, record]));
  const references: Record<string, ReferenceOption[]> = Object.fromEntries(
    Object.entries(records).map(([kind, list]) => [kind, list.map((record) => ({ id: record.id, label: titleOf(record) }))]),
  );
  return (
    <>
      {kinds.map((kind) => {
        const list = records[kind.kind];
        const save = saveAction.bind(null, customerId, kind.kind);
        return (
          <section key={kind.kind} aria-labelledby={`records-${kind.kind}`}>
            <h2 id={`records-${kind.kind}`}>{kind.title}</h2>
            {list.length === 0 ? (
              <p>No {kind.title.toLowerCase()} yet.</p>
            ) : (
              <ul>
                {list.map((record) => (
                  <li key={record.id}>
                    <p>{summary(kind, record, byId)}</p>
                    <details>
                      <summary>Edit {kind.noun}</summary>
                      <RecordForm kind={kind} action={save} initial={record.values} recordId={record.id} idPrefix={`${kind.kind}-${record.id}`} submitLabel={`Save ${kind.noun}`} references={references} />
                    </details>
                    <form action={removeAction.bind(null, customerId, kind.kind, record.id)}>
                      <ConfirmSubmitButton
                        variant="danger"
                        aria-label={`Remove ${kind.noun} ${titleOf(record)}`}
                        confirmation={{
                          title: `Remove ${kind.noun} ${titleOf(record)}?`,
                          description: "It is removed from this customer.",
                          confirmLabel: "Remove",
                          tone: "danger",
                        }}
                      >
                        Remove
                      </ConfirmSubmitButton>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <h3>Add {kind.noun}</h3>
            <RecordForm kind={kind} action={save} initial={emptyValues(kind)} idPrefix={`new-${kind.kind}`} submitLabel={`Add ${kind.noun}`} references={references} />
          </section>
        );
      })}
    </>
  );
}

/** The `customerSections` hook of the workspace pages: the records section for one customer. */
export function createRecordsSections(
  kinds: readonly RecordKind[],
  getService: () => Promise<RecordService>,
  actions: Pick<RecordsSectionProps, "saveAction" | "removeAction">,
) {
  function sectionFor(customerId: string) {
    return <RecordsSection customerId={customerId} kinds={kinds} getService={getService} {...actions} />;
  }
  return sectionFor;
}
