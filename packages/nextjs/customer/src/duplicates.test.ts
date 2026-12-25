import { ObjectId } from "mongodb";
import { duplicateWarnings, findDuplicate } from "./duplicates";
import type { CustomerDoc } from "./store";
import { EMPTY_VALUES } from "./validation";

function doc(name: string, billingEmail: string, archived = false): CustomerDoc {
  return {
    _id: new ObjectId(),
    ownerId: "u1",
    name,
    billingEmail,
    billingAddress: { line1: "1 Main St", line2: "", city: "", region: "", postalCode: "", country: "SG" },
    taxId: "",
    defaultCurrency: EMPTY_VALUES.defaultCurrency,
    defaultPaymentTerms: 30,
    ...(archived ? { archivedAt: new Date() } : {}),
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

const probe = { name: "Acme", billingEmail: "billing@acme.test" };

describe("duplicateWarnings", () => {
  it("is empty when nothing matches", () => {
    expect(duplicateWarnings([doc("Other", "other@x.test")], probe)).toEqual({});
    expect(duplicateWarnings([], probe)).toEqual({});
  });

  it("matches the name and the email ignoring case, each on its own field", () => {
    expect(duplicateWarnings([doc("ACME", "x@x.test")], probe)).toEqual({
      name: { key: "duplicateName", values: { name: "ACME" } },
    });
    expect(duplicateWarnings([doc("Other", "Billing@Acme.TEST")], probe)).toEqual({
      billingEmail: { key: "duplicateEmail", values: { email: "Billing@Acme.TEST" } },
    });
    expect(Object.keys(duplicateWarnings([doc("acme", "billing@acme.test")], probe))).toEqual([
      "name",
      "billingEmail",
    ]);
  });

  it("does not match a partial name", () => {
    expect(duplicateWarnings([doc("Acme Ltd", "x@x.test")], probe)).toEqual({});
  });

  it("includes archived customers and says so", () => {
    expect(duplicateWarnings([doc("Acme", "x@x.test", true)], probe).name).toEqual(
      { key: "duplicateNameArchived", values: { name: "Acme" } },
    );
    expect(duplicateWarnings([doc("o", "billing@acme.test", true)], probe).billingEmail?.key).toBe("duplicateEmailArchived");
  });

  it("reports an active match before an archived one", () => {
    const warnings = duplicateWarnings([doc("Acme", "a@x.test", true), doc("acme", "b@x.test")], probe);
    expect(warnings.name).toEqual({ key: "duplicateName", values: { name: "acme" } });
  });

  it("skips the customer being edited, whatever the id's case", () => {
    const self = doc("Acme", "billing@acme.test");
    const id = self._id.toHexString();
    expect(duplicateWarnings([self], probe, id)).toEqual({});
    expect(duplicateWarnings([self], probe, id.toUpperCase())).toEqual({});
    expect(Object.keys(duplicateWarnings([self], probe, "0".repeat(24)))).toHaveLength(2);
  });
});

describe("findDuplicate", () => {
  it("is undefined when nothing matches", () => {
    expect(findDuplicate([doc("Other", "o@x.test")], probe)).toBeUndefined();
    expect(findDuplicate([], probe)).toBeUndefined();
  });

  it("matches by name or billing email, ignoring case", () => {
    const byName = doc("ACME", "x@x.test");
    const byEmail = doc("Other", "BILLING@acme.test");
    expect(findDuplicate([byName], probe)).toBe(byName);
    expect(findDuplicate([byEmail], probe)).toBe(byEmail);
  });

  it("prefers an active customer over an archived one, and does not change the input order", () => {
    const archived = doc("Acme", "billing@acme.test", true);
    const active = doc("Acme", "other@acme.test");
    const docs = [archived, active];
    expect(findDuplicate(docs, probe)).toBe(active);
    expect(findDuplicate([active, archived], probe)).toBe(active);
    expect(docs).toEqual([archived, active]);
    expect(findDuplicate([archived], probe)).toBe(archived);
  });
});
