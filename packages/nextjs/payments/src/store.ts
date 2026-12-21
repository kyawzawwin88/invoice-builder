import type { Db, ObjectId } from "mongodb";

/**
 * What is kept about a saved payment method: the provider's references and the consent record.
 * Never a card number, expiry or security code.
 */
export interface AutopayDoc {
  ownerId: string;
  customerId: string;
  customerRef: string;
  methodRef: string;
  autopay: boolean;
  consent: { by: string; at: Date; text: string };
  createdAt: Date;
  updatedAt: Date;
}

export type ChargeStatus = "pending" | "succeeded" | "failed";

/** One attempt to charge one invoice for one billing period; `chargeKey` is unique per owner. */
export interface ChargeDoc {
  _id: ObjectId;
  ownerId: string;
  customerId: string;
  chargeKey: string;
  /**
   * The inputs the provider is called with, frozen when the charge is first claimed. A retry
   * reuses them, so the request behind one idempotency key never changes, whatever the customer's
   * current payment method is by then.
   */
  customerRef: string;
  methodRef: string;
  amountMinor: number;
  currency: string;
  status: ChargeStatus;
  chargeRef?: string;
  reason?: string;
  createdAt: Date;
  settledAt?: Date;
}

const DUPLICATE_KEY = 11000;

/** Every read and write is scoped to the owner, so another user's records look missing. */
export function createPaymentsStore(db: Db) {
  const settings = db.collection<AutopayDoc>("autopay_settings");
  const charges = db.collection<Omit<ChargeDoc, "_id">>("autopay_charges");

  return {
    async ensureIndexes(): Promise<void> {
      await settings.createIndexes([{ key: { ownerId: 1, customerId: 1 }, unique: true }]);
      await charges.createIndexes([{ key: { ownerId: 1, chargeKey: 1 }, unique: true }]);
    },

    findSetting(ownerId: string, customerId: string): Promise<AutopayDoc | null> {
      return settings.findOne({ ownerId, customerId }, { projection: { _id: 0 } });
    },

    /** Saves the method and consent, replacing an earlier method of the same customer. */
    async saveSetting(doc: Omit<AutopayDoc, "createdAt">): Promise<void> {
      const { updatedAt, ...fields } = doc;
      await settings.updateOne(
        { ownerId: doc.ownerId, customerId: doc.customerId },
        { $set: { ...fields, updatedAt }, $setOnInsert: { createdAt: updatedAt } },
        { upsert: true },
      );
    },

    /** Turns autopay on or off, keeping the reference and consent; false when nothing is saved. */
    async setAutopay(ownerId: string, customerId: string, autopay: boolean, at: Date): Promise<boolean> {
      const result = await settings.updateOne(
        { ownerId, customerId },
        { $set: { autopay, updatedAt: at } },
      );
      return result.matchedCount === 1;
    },

    /**
     * Claims a charge key. The unique index makes the insert the atomic claim: the first caller
     * gets `claimed`; any other gets the record that already holds the key.
     */
    async beginCharge(
      doc: Omit<ChargeDoc, "_id">,
    ): Promise<{ claimed: true } | { claimed: false; existing: ChargeDoc }> {
      try {
        await charges.insertOne(doc);
        return { claimed: true };
      } catch (error) {
        if ((error as { code?: number }).code !== DUPLICATE_KEY) {
          throw error;
        }
      }
      const existing = (await charges.findOne({ ownerId: doc.ownerId, chargeKey: doc.chargeKey })) as ChargeDoc;
      return { claimed: false, existing };
    },

    /** Settles a pending charge once; false when another caller already settled it. */
    async settleCharge(
      ownerId: string,
      chargeKey: string,
      result: { status: "succeeded"; chargeRef: string } | { status: "failed"; reason: string },
      at: Date,
    ): Promise<boolean> {
      const update = await charges.updateOne(
        { ownerId, chargeKey, status: "pending" },
        { $set: { ...result, settledAt: at } },
      );
      return update.modifiedCount === 1;
    },
  };
}

export type PaymentsStore = ReturnType<typeof createPaymentsStore>;
