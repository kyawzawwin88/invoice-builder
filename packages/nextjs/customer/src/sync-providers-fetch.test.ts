import { MAX_RECORDS, type Fetcher } from "./sync-providers";
import { adapter, json, stub, tokens } from "./sync-providers-test-support";

describe("fetchCustomers", () => {
  it("Xero: pages until a short page, flattens the street address, reports bad records", async () => {
    const full = Array.from({ length: 100 }, (_, i) => ({ ContactID: `c${i}`, Name: `N${i}` }));
    const second = [
      {
        ContactID: "last",
        Name: " Last ",
        EmailAddress: "l@x.test",
        TaxNumber: "T",
        DefaultCurrency: "SGD",
        Addresses: [
          { AddressType: "POBOX", AddressLine1: "box" },
          { AddressType: "STREET", AddressLine1: "1 St", AddressLine2: "L2", City: "C", Region: "R", PostalCode: "P", Country: "X" },
        ],
      },
      { ContactID: "bad", Name: 7 },
      { Name: "no id" },
    ];
    const { fetcher, calls } = stub(json({ Contacts: full }), json({ Contacts: second }));
    const result = await adapter("xero", fetcher).fetchCustomers(tokens);
    expect(calls.map((call) => call.url)).toEqual([
      "https://api.xero.com/api.xro/2.0/Contacts?page=1",
      "https://api.xero.com/api.xro/2.0/Contacts?page=2",
    ]);
    const headers = calls[0].init?.headers as Record<string, string>;
    expect(headers).toMatchObject({ Authorization: "Bearer AT", "xero-tenant-id": "acct" });
    expect(result.records).toHaveLength(101);
    expect(result.records[100]).toEqual({
      id: "last",
      fields: {
        name: "Last",
        email: "l@x.test",
        taxNumber: "T",
        currency: "SGD",
        line1: "1 St",
        line2: "L2",
        city: "C",
        region: "R",
        postalCode: "P",
        country: "X",
      },
    });
    expect(result.errors).toEqual([
      { id: "bad", message: "The record did not have the expected shape." },
      { id: "(unknown)", message: "The record did not have the expected shape." },
    ]);
  });

  it("Xero: a contact without addresses has empty address fields; the first address is the fallback", async () => {
    const { fetcher } = stub(
      json({ Contacts: [{ ContactID: "a", Name: "A" }, { ContactID: "b", Name: "B", Addresses: [{ AddressType: "POBOX", City: "Town" }] }] }),
    );
    const { records } = await adapter("xero", fetcher).fetchCustomers(tokens);
    expect(records[0].fields.city).toBe("");
    expect(records[1].fields.city).toBe("Town");
  });

  it("QuickBooks: pages by start position and flattens the billing address", async () => {
    const full = Array.from({ length: 100 }, (_, i) => ({ Id: `${i}`, DisplayName: `N${i}` }));
    const { fetcher, calls } = stub(
      json({ QueryResponse: { Customer: full } }),
      json({
        QueryResponse: {
          Customer: [
            {
              Id: "x",
              DisplayName: "Maple",
              CompanyName: "Maple Co",
              PrimaryEmailAddr: { Address: "m@x.test" },
              CurrencyRef: { value: "USD" },
              BillAddr: { Line1: "1", Line2: "2", City: "C", CountrySubDivisionCode: "TX", PostalCode: "7", Country: "US" },
            },
          ],
        },
      }),
    );
    const result = await adapter("quickbooks", fetcher).fetchCustomers({ ...tokens, accountId: "R 1" });
    expect(decodeURIComponent(calls[0].url)).toContain("/company/R 1/query");
    expect(decodeURIComponent(calls[0].url)).toContain("startposition 1 maxresults 100");
    expect(decodeURIComponent(calls[1].url)).toContain("startposition 101 maxresults 100");
    expect(result.records[100].fields).toEqual({
      name: "Maple",
      company: "Maple Co",
      email: "m@x.test",
      currency: "USD",
      line1: "1",
      line2: "2",
      city: "C",
      region: "TX",
      postalCode: "7",
      country: "US",
    });
  });

  it("QuickBooks: an empty company has no Customer array", async () => {
    const { fetcher } = stub(json({ QueryResponse: {} }));
    expect(await adapter("quickbooks", fetcher).fetchCustomers(tokens)).toEqual({ records: [], errors: [] });
  });

  it("QuickBooks: a customer without optional parts has empty fields", async () => {
    const { fetcher } = stub(json({ QueryResponse: { Customer: [{ Id: "1", DisplayName: "Solo" }] } }));
    expect((await adapter("quickbooks", fetcher).fetchCustomers(tokens)).records[0].fields.email).toBe("");
  });

  it("HubSpot: follows paging.next.after; name is the company, else the contact", async () => {
    const { fetcher, calls } = stub(
      json({
        results: [
          { id: "1", properties: { company: "Orbit", firstname: "Sam", lastname: "Lee", email: "o@x.test", address: "A", city: "C", state: "S", zip: "Z", country: "IE" } },
          { id: "2", properties: { company: null, firstname: "Kim", lastname: null } },
          { id: "bad", properties: "nope" },
        ],
        paging: { next: { after: "cur/1" } },
      }),
      json({ results: [] }),
    );
    const result = await adapter("hubspot", fetcher).fetchCustomers(tokens);
    expect(calls[0].url).toContain("https://api.hubapi.com/crm/v3/objects/contacts?limit=100");
    expect(calls[0].url).not.toContain("after=");
    expect(calls[1].url).toContain("after=cur%2F1");
    expect(result.records.map((r) => r.fields.name)).toEqual(["Orbit", "Kim"]);
    expect(result.records[0].fields).toMatchObject({ contactName: "Sam Lee", line1: "A", region: "S", postalCode: "Z" });
    expect(result.errors).toEqual([{ id: "bad", message: "The record did not have the expected shape." }]);
  });

  it("fails the run for an envelope of the wrong shape or invalid JSON", async () => {
    await expect(adapter("xero", stub(json({ Contacts: "no" })).fetcher).fetchCustomers(tokens)).rejects.toThrow(
      "Xero sent a response that could not be read.",
    );
    await expect(adapter("hubspot", stub(new Response("nope")).fetcher).fetchCustomers(tokens)).rejects.toThrow(
      "could not be read",
    );
  });

  it("stops at the per-run record cap", async () => {
    const page = { Contacts: Array.from({ length: 100 }, (_, i) => ({ ContactID: `c${i}`, Name: "N" })) };
    const { fetcher, calls } = stub();
    const endless: Fetcher = async (url, init) => {
      await fetcher(url, init);
      return json(page);
    };
    const result = await adapter("xero", endless).fetchCustomers(tokens);
    expect(result.records).toHaveLength(MAX_RECORDS);
    expect(calls).toHaveLength(MAX_RECORDS / 100);
  });
});
