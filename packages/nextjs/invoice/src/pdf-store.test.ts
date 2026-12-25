import { MongoServerError, type Db } from "mongodb";
import { createPdfJobStore } from "./pdf-store";

const failing = (error: unknown) =>
  createPdfJobStore({
    collection: () => ({
      updateOne: async () => {
        throw error;
      },
    }),
  } as unknown as Db);

describe("starting a PDF job", () => {
  it.each([new Error("database down"), new MongoServerError({ code: 2, message: "bad value" })])(
    "passes on any error but a duplicate key: %s",
    async (error) => {
      await expect(failing(error).start("u", "i", "a", new Date(), new Date())).rejects.toBe(error);
    },
  );
});
