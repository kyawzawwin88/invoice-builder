"use server";

import type { RecordFormState } from "@invoice-builder/nextjs-customer-records";
import { records } from "./records";

export async function saveRecord(customerId: string, kind: string, state: RecordFormState, formData: FormData) {
  return records.actions.saveRecord(customerId, kind, state, formData);
}

export async function removeRecord(customerId: string, kind: string, recordId: string) {
  return records.actions.removeRecord(customerId, kind, recordId);
}
