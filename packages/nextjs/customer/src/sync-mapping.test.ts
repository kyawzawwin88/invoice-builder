import { mapRecord, mappingComplete, readMapping } from "./sync-mapping";

const record = {
  id: "1",
  fields: { n: " Acme ", e: "a@acme.test", cur: " sgd ", terms: "", blank: "", city: "" },
};

describe("mapRecord", () => {
  it("trims, upper-cases currency and skips unmapped fields", () => {
    expect(mapRecord(record, { name: "n", billingEmail: "e", defaultCurrency: "cur" })).toEqual({
      name: "Acme",
      billingEmail: "a@acme.test",
      defaultCurrency: "SGD",
    });
  });

  it("leaves a defaulted field out when the provider value is empty, but keeps an empty text field", () => {
    expect(mapRecord(record, { name: "n", defaultPaymentTerms: "terms", defaultCurrency: "blank", city: "city" })).toEqual({
      name: "Acme",
      city: "",
    });
  });

  it("treats a provider key the record lacks as empty", () => {
    expect(mapRecord(record, { name: "n", taxId: "missing" })).toEqual({ name: "Acme", taxId: "" });
  });
});

describe("readMapping", () => {
  it("keeps only known provider fields", () => {
    const form = new FormData();
    form.set("map-name", "n");
    form.set("map-billingEmail", "e");
    form.set("map-taxId", "nope");
    form.set("map-city", "");
    form.set("map-country", new File([""], "x"));
    expect(readMapping(form, ["n", "e"])).toEqual({ name: "n", billingEmail: "e" });
  });
});

describe("mappingComplete", () => {
  it("needs name and billing email", () => {
    expect(mappingComplete({ name: "n", billingEmail: "e" })).toBe(true);
    expect(mappingComplete({ name: "n" })).toBe(false);
    expect(mappingComplete({ billingEmail: "e" })).toBe(false);
  });
});
