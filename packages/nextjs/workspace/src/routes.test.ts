const mocks = vi.hoisted(() => ({ callback: vi.fn(), pdf: vi.fn() }));

vi.mock("@invoice-builder/nextjs-statement", () => ({
  createStatementCallbackRoute: mocks.callback.mockImplementation(() => ({ POST: "post" })),
  createStatementPdfRoute: mocks.pdf.mockImplementation(() => ({ GET: "get" })),
}));
vi.mock("./services", () => ({
  createWorkspaceServices: () => ({ getStatementService: "statement-service-getter" }),
}));

import { createWorkspaceRoutes } from "./routes";

describe("createWorkspaceRoutes", () => {
  it("builds the statement route handlers for the app's id and statement service", () => {
    expect(createWorkspaceRoutes("freelancers")).toEqual({
      statementCallback: { POST: "post" },
      statementPdf: { GET: "get" },
    });
    expect(mocks.callback).toHaveBeenCalledWith("freelancers", "statement-service-getter");
    expect(mocks.pdf).toHaveBeenCalledWith("statement-service-getter");
  });
});
