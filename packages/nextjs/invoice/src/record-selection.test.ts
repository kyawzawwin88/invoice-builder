import { checkRecordIds, readRecordIds, type ListSelectable } from "./record-selection";

function form(value?: string) {
  const data = new FormData();
  if (value !== undefined) {
    data.set("selectedRecordIds", value);
  }
  return data;
}

const list: ListSelectable = async (ownerId, [customerId]) =>
  new Map(ownerId === "u1" && customerId === "c1" ? [["c1", [{ id: "a", label: "A", detail: "" }]]] : []);

describe("readRecordIds", () => {
  it.each([
    [undefined, []],
    ["[]", []],
    ['["a","b"]', ["a", "b"]],
    ["not json", ["not json"]],
    ['{"a":1}', ['{"a":1}']],
    ["[1]", ["[1]"]],
  ])("reads %s", (value, ids) => {
    expect(readRecordIds(form(value))).toEqual(ids);
  });
});

describe("checkRecordIds", () => {
  it("removes duplicates and names the ids the list does not offer", async () => {
    await expect(checkRecordIds(list, "u1", "c1", ["a", "a", "b"])).resolves.toEqual({ unique: ["a", "b"], invalid: ["b"] });
  });

  it.each([
    ["another owner", "u2", "c1"],
    ["another customer", "u1", "c2"],
    ["a customer id that names an object member", "u1", "__proto__"],
  ])("offers nothing for %s", async (_case, owner, customer) => {
    await expect(checkRecordIds(list, owner, customer, ["a"])).resolves.toMatchObject({ invalid: ["a"] });
  });

  it("accepts no id without a list, and asks nothing when none is submitted", async () => {
    await expect(checkRecordIds(undefined, "u1", "c1", ["a"])).resolves.toMatchObject({ invalid: ["a"] });
    const unused = vi.fn();
    await expect(checkRecordIds(unused, "u1", "c1", [])).resolves.toEqual({ unique: [], invalid: [] });
    expect(unused).not.toHaveBeenCalled();
  });
});
