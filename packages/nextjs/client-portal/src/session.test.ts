import { PORTAL_COOKIE, currentPortalSession } from "./session";

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: mocks.get }) }));

const service = { resolve: vi.fn() };
const getService = async () => service as never;

beforeEach(() => vi.clearAllMocks());

describe("currentPortalSession", () => {
  it("is null without a portal cookie and never reads the workspace cookie", async () => {
    mocks.get.mockImplementation((name: string) => (name === "ib_session" ? { value: "workspace-token" } : undefined));
    expect(await currentPortalSession(getService)).toBeNull();
    expect(mocks.get).toHaveBeenCalledWith(PORTAL_COOKIE);
    expect(mocks.get).not.toHaveBeenCalledWith("ib_session");
    expect(service.resolve).not.toHaveBeenCalled();
  });

  it("resolves the portal cookie through the service", async () => {
    mocks.get.mockReturnValue({ value: "portal-token" });
    service.resolve.mockResolvedValue({ ownerId: "u1", customerId: "c1" });
    expect(await currentPortalSession(getService)).toEqual({ ownerId: "u1", customerId: "c1" });
    expect(service.resolve).toHaveBeenCalledWith("portal-token");
  });
});
