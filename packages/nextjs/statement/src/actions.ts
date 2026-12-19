import { createAuth } from "@invoice-builder/nextjs-auth";
import { revalidatePath } from "next/cache";
import type { StatementResult, StatementService } from "./service";

/** `error` says what failed; the panel also reads the stored state, so a retry is always offered. */
export type StatementActionState = { error: string } | undefined;

/**
 * Generate, retry and send for one customer. Each resolves the session first, and the service
 * scopes every read and write to that owner, so one user cannot act on another's customer.
 */
export function createStatementActions(getService: () => Promise<StatementService>, auth = createAuth()) {
  function action(run: (service: StatementService, ownerId: string, customerId: string) => Promise<StatementResult>) {
    return async function (customerId: string): Promise<StatementActionState> {
      const user = await auth.requireSession();
      const result = await run(await getService(), user.userId, customerId.toLowerCase());
      revalidatePath(`/customers/${customerId}`);
      return result.ok ? undefined : { error: result.error };
    };
  }

  return {
    generateStatement: action((service, ownerId, customerId) => service.generate(ownerId, customerId)),
    retryStatement: action((service, ownerId, customerId) => service.retry(ownerId, customerId)),
    sendStatement: action((service, ownerId, customerId) => service.send(ownerId, customerId)),
  };
}

export type StatementActions = ReturnType<typeof createStatementActions>;
