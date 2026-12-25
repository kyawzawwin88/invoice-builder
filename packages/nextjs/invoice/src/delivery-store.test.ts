import type { Db } from "mongodb";
import { createDeliveryStore } from "./delivery-store";

describe("the delivery store", () => {
  it("passes on any error but a duplicate key", async () => {
    const error = new Error("database down");
    const fail = async () => {
      throw error;
    };
    const store = createDeliveryStore({ collection: () => ({ insertOne: fail }) } as unknown as Db);
    await expect(store.insert({} as never)).rejects.toBe(error);
  });
});
