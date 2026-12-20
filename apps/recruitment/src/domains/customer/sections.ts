import { createRecordsSections } from "@invoice-builder/nextjs-customer-records";
import { removeRecord, saveRecord } from "./actions";
import { KINDS, records } from "./records";

/** Passed to the shared workspace pages as `customerSections`. */
export const customerSections = createRecordsSections(KINDS, records.getRecordService, { saveAction: saveRecord, removeAction: removeRecord });
