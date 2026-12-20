export { createRecordActions, type RecordActions, type RecordFormState } from "./actions";
export {
  CONTRACT,
  CONTRACT_AND_PROJECT_KINDS,
  PROJECT,
  PROJECT_STATUSES,
  type CustomerRecord,
  type FieldDef,
  type FieldType,
  type RecordKind,
  type RecordValues,
} from "./definition";
export { createRecordsRuntime, type RecordsEnv } from "./runtime";
export { createRecordService, type OwnsCustomer, type RecordService, type SaveResult } from "./service";
export { createRecordsSections, RecordsSection } from "./section";
export { createCustomerRecords } from "./records";
