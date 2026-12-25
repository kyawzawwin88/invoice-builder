import {
  contactSetErrors,
  emptyContactValues,
  readContactFields,
  recipientFieldName,
  resolveRecipients,
  validateContact,
  type Contact,
} from "./contacts";

const valid = { name: " Ann ", email: " ann@acme.test ", role: " Accounts payable ", recipient: "to" };
const contact = (id: string, email: string, recipient: Contact["recipient"]): Contact => ({
  id,
  name: `Name ${id}`,
  email,
  role: "Finance",
  recipient,
});

describe("readContactFields", () => {
  it("reads the four fields and defaults missing or file values to empty", () => {
    const data = new FormData();
    data.set("name", "Ann");
    data.set("email", new File([], "x"));
    expect(readContactFields(data)).toEqual({ name: "Ann", email: "", role: "", recipient: "" });
  });
});

describe("validateContact", () => {
  it("trims the values", () => {
    expect(validateContact(valid)).toEqual({
      ok: true,
      value: { name: "Ann", email: "ann@acme.test", role: "Accounts payable", recipient: "to" },
    });
  });

  it("requires name, email and role", () => {
    expect(validateContact(emptyContactValues())).toEqual({
      ok: false,
      errors: { name: { key: "nameRequired" }, email: { key: "emailRequired" }, role: { key: "roleRequired" } },
    });
  });

  it("limits role to 100 characters", () => {
    expect(validateContact({ ...valid, role: "r".repeat(100) }).ok).toBe(true);
    expect(validateContact({ ...valid, role: "r".repeat(101) })).toEqual({
      ok: false,
      errors: { role: { key: "roleTooLong", values: { max: 100 } } },
    });
  });

  it("uses the customer email rule", () => {
    expect(validateContact({ ...valid, email: "not-an-email" })).toEqual({
      ok: false,
      errors: { email: { key: "invalidEmail" } },
    });
  });

  it("rejects an unknown recipient choice", () => {
    expect(validateContact({ ...valid, recipient: "bcc" })).toEqual({
      ok: false,
      errors: { recipient: { key: "invalidRecipient" } },
    });
  });
});

describe("contactSetErrors", () => {
  it("rejects a repeated email in any case", () => {
    const set = [contact("1", "Ann@Acme.test", "to"), contact("2", "ann@acme.test", "none")];
    expect(contactSetErrors(set, "2")).toEqual({ email: { key: "duplicateEmail" } });
  });

  it("requires a To contact whenever contacts exist", () => {
    const set = [contact("1", "a@x.test", "cc")];
    expect(contactSetErrors(set, "1")).toEqual({
      form: { key: "needsTo" },
    });
  });

  it("accepts an empty set and a valid set", () => {
    expect(contactSetErrors([], "1")).toBeNull();
    expect(contactSetErrors([contact("1", "a@x.test", "to"), contact("2", "b@x.test", "cc")], "2")).toBeNull();
  });
});

describe("resolveRecipients", () => {
  const contacts = [contact("1", "a@x.test", "to"), contact("2", "b@x.test", "cc"), contact("3", "c@x.test", "none")];

  it("falls back to the billing email without contacts", () => {
    expect(resolveRecipients("bill@x.test", [], new Map())).toEqual({
      ok: true,
      recipients: { to: ["bill@x.test"], cc: [] },
    });
  });

  it("uses the saved defaults", () => {
    expect(resolveRecipients("bill@x.test", contacts, new Map())).toEqual({
      ok: true,
      recipients: { to: ["a@x.test"], cc: ["b@x.test"] },
    });
  });

  it("lets this send override the defaults", () => {
    const chosen = new Map([["1", "cc"], ["2", "none"], ["3", "to"]]);
    expect(resolveRecipients("bill@x.test", contacts, chosen)).toEqual({
      ok: true,
      recipients: { to: ["c@x.test"], cc: ["a@x.test"] },
    });
  });

  it("needs a To recipient", () => {
    expect(resolveRecipients("b@x.test", contacts, new Map([["1", "none"]]))).toEqual({
      ok: false,
      error: "Choose at least one contact to receive invoice emails as To",
      problem: { key: "needsTo" },
    });
  });

  it("rejects an unknown choice", () => {
    expect(resolveRecipients("b@x.test", contacts, new Map([["1", "bcc"]]))).toEqual({
      ok: false,
      error: "Choose To, CC or Not sent for Name 1",
      problem: { key: "invalidRecipientFor", values: { name: "Name 1" } },
    });
  });
});

it("names a contact's recipient field after the contact", () => {
  expect(recipientFieldName("c1")).toBe("recipient-c1");
});
