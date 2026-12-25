import { createAuth } from "@invoice-builder/nextjs-auth";
import { translator, type Term, type Translate } from "@invoice-builder/nextjs-app-shell/i18n";
import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
import type { RecordFormState } from "./actions";
import type { CustomerRecord, RecordKind, RecordValues } from "./definition";
import { wordsOf } from "./localized-kind";
import { SECTION_TEXT } from "./messages/records";
import { RecordForm, type ReferenceOption } from "./record-form";
import type { RecordService } from "./service";
import { ConfirmSubmitButton } from "@invoice-builder/nextjs-app-shell";

interface RecordsSectionProps {
  customerId: string;
  kinds: readonly RecordKind[];
  getService: () => Promise<RecordService>;
  saveAction: (customerId: string, kind: string, state: RecordFormState, formData: FormData) => Promise<RecordFormState>;
  removeAction: (customerId: string, kind: string, recordId: string) => Promise<void>;
  /** What the app calls the people it bills. */
  term?: Term;
}

/** A record's title: the value of its first field. */
function titleOf(record: CustomerRecord): string {
  return Object.values(record.values)[0];
}

type Words = ReturnType<typeof wordsOf>;

/** One line of a record: its field values in definition order, with a referenced record shown by its title. */
function summary(kind: RecordKind, words: Words, record: CustomerRecord, byId: ReadonlyMap<string, CustomerRecord>): string {
  return kind.fields
    .filter((field) => record.values[field.name] !== "")
    .map((field) => {
      const value = record.values[field.name];
      const target = field.type === "reference" ? byId.get(value) : undefined;
      const shown = field.type === "select" ? words.option(value) : value;
      return `${words.field(field.name)}: ${target ? titleOf(target) : shown}`;
    })
    .join(" · ");
}

function emptyValues(kind: RecordKind): RecordValues {
  return Object.fromEntries(kind.fields.map((field) => [field.name, field.type === "select" ? field.options[0] : ""]));
}

interface ViewContext {
  kind: RecordKind;
  words: Words;
  t: Translate<(typeof SECTION_TEXT)["en"]>;
  save: Parameters<typeof RecordForm>[0]["action"];
  references: Readonly<Record<string, readonly ReferenceOption[]>>;
}

/** One record with its edit form and remove control. */
function RecordItem({
  view: { kind, words, t, save, references },
  record,
  byId,
  remove,
}: Readonly<{ view: ViewContext; record: CustomerRecord; byId: ReadonlyMap<string, CustomerRecord>; remove: () => Promise<void> }>) {
  const named = { noun: words.noun, name: titleOf(record) };
  return (
    <li>
      <p>{summary(kind, words, record, byId)}</p>
      <details>
        <summary>{t("edit", { noun: words.noun })}</summary>
        <RecordForm kind={kind} action={save} initial={record.values} recordId={record.id} idPrefix={`${kind.kind}-${record.id}`} submitLabel={t("save", { noun: words.noun })} references={references} />
      </details>
      <form action={remove}>
        <ConfirmSubmitButton
          variant="danger"
          aria-label={t("removeLabel", named)}
          confirmation={{
            title: t("removeTitle", named),
            description: t("removeDescription"),
            confirmLabel: t("remove"),
            tone: "danger",
          }}
        >
          {t("remove")}
        </ConfirmSubmitButton>
      </form>
    </li>
  );
}

/** The customer's records of every kind the app tracks, with edit, remove and add controls. */
export async function RecordsSection({ customerId, kinds, getService, saveAction, removeAction, term = "customer" }: Readonly<RecordsSectionProps>) {
  const user = await createAuth().requireSession();
  const records = await (await getService()).list(user.userId, customerId);
  if (!records) {
    return null;
  }
  const language = await getLanguage();
  const t = translator(SECTION_TEXT, { language, term });
  const byId = new Map(Object.values(records).flat().map((record) => [record.id, record]));
  const references: Record<string, ReferenceOption[]> = Object.fromEntries(
    Object.entries(records).map(([kind, list]) => [kind, list.map((record) => ({ id: record.id, label: titleOf(record) }))]),
  );
  return (
    <>
      {kinds.map((kind) => {
        const list = records[kind.kind];
        const words = wordsOf(kind, language);
        const view = { kind, words, t, references, save: saveAction.bind(null, customerId, kind.kind) };
        return (
          <section key={kind.kind} aria-labelledby={`records-${kind.kind}`}>
            <h2 id={`records-${kind.kind}`}>{words.title}</h2>
            {list.length === 0 ? (
              <p>{t("none", { title: words.title.toLowerCase() })}</p>
            ) : (
              <ul>
                {list.map((record) => (
                  <RecordItem key={record.id} view={view} record={record} byId={byId} remove={removeAction.bind(null, customerId, kind.kind, record.id)} />
                ))}
              </ul>
            )}
            <h3>{t("add", { noun: words.noun })}</h3>
            <RecordForm kind={kind} action={view.save} initial={emptyValues(kind)} idPrefix={`new-${kind.kind}`} submitLabel={t("add", { noun: words.noun })} references={references} />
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
  term: Term = "customer",
) {
  function sectionFor(customerId: string) {
    return <RecordsSection customerId={customerId} kinds={kinds} getService={getService} term={term} {...actions} />;
  }
  return sectionFor;
}
