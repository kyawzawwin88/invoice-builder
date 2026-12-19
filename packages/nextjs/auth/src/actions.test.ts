const auth = vi.hoisted(() => ({
  register: vi.fn(async () => ({ error: "register" })),
  signIn: vi.fn(async () => ({ error: "sign-in" })),
}));

vi.mock("./next-auth", () => ({ createAuth: () => auth }));

it("delegates the shared server actions to the app's auth", async () => {
  const { register, signIn } = await import("./actions");
  const data = new FormData();
  await expect(register(undefined, data)).resolves.toEqual({ error: "register" });
  await expect(signIn(undefined, data)).resolves.toEqual({ error: "sign-in" });
  expect(auth.register).toHaveBeenCalledWith(undefined, data);
});
