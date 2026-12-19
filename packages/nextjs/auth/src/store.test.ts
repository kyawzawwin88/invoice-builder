import type { Db } from "mongodb";
import { createAuthStore } from "./store";

describe("insertUser error handling", () => {
  it("rethrows errors that are not duplicate-key errors", async () => {
    const failure = new Error("network down");
    const collection = { insertOne: () => Promise.reject(failure) };
    const store = createAuthStore({ collection: () => collection } as unknown as Db);
    await expect(
      store.insertUser({
        emailIndex: "i",
        emailCipher: "c",
        passwordHash: "h",
        createdAt: new Date(),
      }),
    ).rejects.toBe(failure);
  });
});
