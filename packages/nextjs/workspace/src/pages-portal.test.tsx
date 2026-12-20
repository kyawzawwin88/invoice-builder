import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

const pages = createTestPages("freelancers");

describe("client portal pages", () => {
  it("shows the visitor's own overview and the portal actions, with no workspace session read", async () => {
    mocks.portalSession.mockResolvedValue({ ownerId: "u1", customerId: "c1" });
    mocks.portalOverview.mockResolvedValue({ customerName: "Acme" });
    render((await pages.PortalPage()) as ReactNode);
    expect(mocks.portalOverview).toHaveBeenCalledWith({ ownerId: "u1", customerId: "c1" });
    expect(screen.getByText("portal Acme portal-pay portal-sign-out")).toBeTruthy();
    expect(mocks.requireSession).not.toHaveBeenCalled();
  });

  it("reads nothing and shows the invalid-link page without a portal session", async () => {
    mocks.portalSession.mockResolvedValue(null);
    render((await pages.PortalPage()) as ReactNode);
    expect(mocks.portalOverview).not.toHaveBeenCalled();
    expect(screen.getByText("portal invalid")).toBeTruthy();
  });

  it("shows the invalid-link page when the customer no longer exists", async () => {
    mocks.portalSession.mockResolvedValue({ ownerId: "u1", customerId: "gone" });
    mocks.portalOverview.mockResolvedValue(null);
    render((await pages.PortalPage()) as ReactNode);
    expect(screen.getByText("portal invalid")).toBeTruthy();
  });

  it("serves the invalid-link page for the login route's failures", () => {
    render(pages.PortalLinkInvalidPage() as ReactNode);
    expect(screen.getByText("portal invalid")).toBeTruthy();
  });
});
