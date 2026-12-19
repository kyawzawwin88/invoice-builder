import { createStatementCallbackRoute, createStatementPdfRoute } from "@invoice-builder/nextjs-statement";
import { createWorkspaceServices } from "./services";

/**
 * Route handlers shared by every app, given the app's id. Each app re-exports one handler
 * per route file, the same way it re-exports pages.
 */
export function createWorkspaceRoutes(appId: string) {
  const { getStatementService } = createWorkspaceServices(appId);
  return {
    statementCallback: createStatementCallbackRoute(appId, getStatementService),
    statementPdf: createStatementPdfRoute(getStatementService),
  };
}
