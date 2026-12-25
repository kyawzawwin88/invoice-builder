import { SESSION_COOKIE, createAuth } from "./next-auth";
import type { AuthService } from "./service";

const jar = new Map<string, string>();
const set = vi.fn((name: string, value: string) => void jar.set(name, value));
const del = vi.fn((name: string) => void jar.delete(name));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
    set,
    delete: del,
  }),
}));
vi.mock("./runtime", () => ({ getAuthService: async () => service }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));

const expiresAt = new Date("2026-02-01T00:00:00Z");
const service = {
  register: vi.fn(),
  signIn: vi.fn(),
  validateSession: vi.fn(),
  signOut: vi.fn(),
  selectApp: vi.fn(),
} satisfies AuthService;
const auth = createAuth({ getService: async () => service, secure: true });

function form(entries: Record<string, string | File>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(entries)) data.set(name, value);
  return data;
}

beforeEach(() => {
  jar.clear();
  vi.clearAllMocks();
});

describe("register", () => {
  it("returns the service error", async () => {
    service.register.mockResolvedValue({ ok: false, error: "duplicateEmail" });
    await expect(auth.register(undefined, form({ email: "a@b.co", password: "x" }))).resolves.toEqual({
      error: "An account with this email already exists",
      email: "a@b.co",
    });
  });

  it("redirects to sign-in on success, treating non-string fields as empty", async () => {
    service.register.mockResolvedValue({ ok: true });
    await expect(
      auth.register(undefined, form({ email: new File([], "e"), password: "p" })),
    ).rejects.toThrow("REDIRECT:/login");
    expect(service.register).toHaveBeenCalledWith({ email: "", password: "p" });
  });
});

describe("signIn", () => {
  it("returns the generic error and sets no cookie", async () => {
    service.signIn.mockResolvedValue({ ok: false, error: "invalidLogin" });
    await expect(auth.signIn(undefined, form({ email: "a@b.co", password: "p" }))).resolves.toEqual({
      error: "Invalid email or password",
      email: "a@b.co",
    });
    expect(set).not.toHaveBeenCalled();
  });

  it("sets an HttpOnly SameSite=Lax cookie and redirects", async () => {
    service.signIn.mockResolvedValue({ ok: true, token: "tok", expiresAt });
    await expect(auth.signIn(undefined, form({ email: "a@b.co", password: "p" }))).rejects.toThrow(
      "REDIRECT:/dashboard",
    );
    expect(set).toHaveBeenCalledWith(SESSION_COOKIE, "tok", {
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      expires: expiresAt,
    });
  });
});

describe("errors in the chosen language", () => {
  it.each([
    ["invalidEmail", "မှန်ကန်သော အီးမေးလ်လိပ်စာကို ထည့်ပါ"],
    ["passwordTooShort", "စကားဝှက်သည် အနည်းဆုံး စာလုံး 8 လုံး ရှိရပါမည်"],
    ["passwordTooLong", "စကားဝှက်သည် အများဆုံး စာလုံး 128 လုံးသာ ဖြစ်ရပါမည်"],
  ])("reports %s in Burmese with its limit", async (error, message) => {
    jar.set("ib-lang", "my");
    service.register.mockResolvedValue({ ok: false, error });
    await expect(auth.register(undefined, form({ email: "a@b.co", password: "x" }))).resolves.toEqual({
      error: message,
      email: "a@b.co",
    });
  });
});

describe("signOut", () => {
  it("revokes the session, clears the cookie, and redirects", async () => {
    jar.set(SESSION_COOKIE, "tok");
    await expect(auth.signOut()).rejects.toThrow("REDIRECT:/login");
    expect(service.signOut).toHaveBeenCalledWith("tok");
    expect(del).toHaveBeenCalledWith(SESSION_COOKIE);
  });

  it("still clears and redirects without a cookie", async () => {
    await expect(auth.signOut()).rejects.toThrow("REDIRECT:/login");
    expect(service.signOut).not.toHaveBeenCalled();
    expect(del).toHaveBeenCalledWith(SESSION_COOKIE);
  });
});

describe("requireSession", () => {
  it("redirects without a cookie", async () => {
    await expect(auth.requireSession()).rejects.toThrow("REDIRECT:/login");
    expect(service.validateSession).not.toHaveBeenCalled();
  });

  it("redirects when the session is invalid, expired, or revoked", async () => {
    jar.set(SESSION_COOKIE, "tok");
    service.validateSession.mockResolvedValue(null);
    await expect(auth.requireSession()).rejects.toThrow("REDIRECT:/login");
  });

  it("returns the user for a valid session", async () => {
    jar.set(SESSION_COOKIE, "tok");
    service.validateSession.mockResolvedValue({ userId: "1", email: "a@b.co" });
    await expect(auth.requireSession()).resolves.toEqual({ userId: "1", email: "a@b.co" });
  });
});

describe("requireSelectedApp", () => {
  it("redirects to the selection page without a selected app", async () => {
    jar.set(SESSION_COOKIE, "tok");
    service.validateSession.mockResolvedValue({ userId: "1", email: "a@b.co" });
    await expect(auth.requireSelectedApp()).rejects.toThrow("REDIRECT:/select-app");
  });

  it("returns the user with their app", async () => {
    jar.set(SESSION_COOKIE, "tok");
    service.validateSession.mockResolvedValue({ userId: "1", email: "a@b.co", selectedApp: "freelancers" });
    await expect(auth.requireSelectedApp()).resolves.toEqual({
      userId: "1",
      email: "a@b.co",
      selectedApp: "freelancers",
    });
  });

  it("sends a signed-out user to sign-in", async () => {
    await expect(auth.requireSelectedApp()).rejects.toThrow("REDIRECT:/login");
  });
});

describe("selectApp", () => {
  beforeEach(() => {
    jar.set(SESSION_COOKIE, "tok");
    service.validateSession.mockResolvedValue({ userId: "1", email: "a@b.co" });
  });

  it("stores the choice and redirects to the destination dashboard", async () => {
    await expect(auth.selectApp(form({ appId: "recruitment" }))).rejects.toThrow(
      "REDIRECT:http://localhost:3003/dashboard",
    );
    expect(service.selectApp).toHaveBeenCalledWith("1", "recruitment");
  });

  it.each<Record<string, string>>([{ appId: "nope" }, {}])("redirects to the selection page for %j", async (entries) => {
    await expect(auth.selectApp(form(entries))).rejects.toThrow("REDIRECT:/select-app");
    expect(service.selectApp).not.toHaveBeenCalled();
  });

  it("requires a session", async () => {
    jar.clear();
    await expect(auth.selectApp(form({ appId: "freelancers" }))).rejects.toThrow("REDIRECT:/login");
    expect(service.selectApp).not.toHaveBeenCalled();
  });
});

describe("defaults", () => {
  it("uses the shared runtime service and non-secure cookies outside production", async () => {
    jar.set(SESSION_COOKIE, "tok");
    service.validateSession.mockResolvedValue({ userId: "1", email: "a@b.co" });
    await expect(createAuth().requireSession()).resolves.toEqual({ userId: "1", email: "a@b.co" });
    service.signIn.mockResolvedValue({ ok: true, token: "t", expiresAt });
    await expect(createAuth().signIn(undefined, form({}))).rejects.toThrow("REDIRECT");
    expect(set).toHaveBeenCalledWith(SESSION_COOKIE, "t", expect.objectContaining({ secure: false }));
  });
});
