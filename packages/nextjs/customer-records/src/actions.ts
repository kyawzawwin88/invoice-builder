import { createAuth } from "@invoice-builder/nextjs-auth";
import { revalidatePath } from "next/cache";
import type { RecordKind, RecordValues } from "./definition";
import type { RecordService } from "./service";
import { readValues } from "./validation";

export interface RecordFormState {
  error?: string;
  saved?: boolean;
  /** The submitted values, so a refused save does not lose what the user typed. */
  values?: RecordValues;
}

/** Server action bodies for records; the app's own `"use server"` file wraps them. */
export function createRecordActions(kinds: readonly RecordKind[], getService: () => Promise<RecordService>) {
  const auth = createAuth();
  const page = (customerId: string) => `/customers/${customerId}`;

  async function saveRecord(customerId: string, kindName: string, _state: RecordFormState, formData: FormData): Promise<RecordFormState> {
    const user = await auth.requireSession();
    const kind = kinds.find((candidate) => candidate.kind === kindName);
    if (!kind) {
      return { error: "Unknown record type" };
    }
    const values = readValues(kind, formData);
    const recordId = formData.get("recordId");
    const result = await (
      await getService()
    ).save(user.userId, customerId, kind.kind, typeof recordId === "string" && recordId !== "" ? recordId : null, values);
    if (!result.ok) {
      return { error: result.error, values };
    }
    revalidatePath(page(customerId));
    return { saved: true };
  }

  async function removeRecord(customerId: string, kindName: string, recordId: string): Promise<void> {
    const user = await auth.requireSession();
    await (await getService()).remove(user.userId, customerId, kindName, recordId);
    revalidatePath(page(customerId));
  }

  return { saveRecord, removeRecord };
}

export type RecordActions = ReturnType<typeof createRecordActions>;
