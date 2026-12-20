// @vitest-environment node
import { ObjectId } from "mongodb";
import { person, setupWorkspaces } from "./plan-test-support";

const { workspace } = setupWorkspaces("customer_plan_limit_unarchive_test");

describe("active customer limit on unarchive", () => {
  async function full() {
    const ws = await workspace("tiny");
    const archived = await ws.add("Retired");
    await ws.service.archive(ws.ownerId, archived);
    await ws.add("One");
    await ws.add("Two");
    return { ...ws, archived };
  }

  it("rejects at the limit and leaves the customer archived", async () => {
    const { ownerId, service, archived } = await full();
    expect(await service.unarchive(ownerId, archived)).toEqual({
      ok: false,
      limitReached: { plan: "tiny", planLabel: "Tiny", limit: 2 },
    });
    expect(await service.getDetail(ownerId, archived)).toMatchObject({ archived: true });
  });

  it("succeeds below the limit", async () => {
    const { ownerId, service, archived } = await full();
    const [one] = (await service.listSummaries(ownerId)).filter((c) => c.name === "One");
    await service.archive(ownerId, one.id);
    expect(await service.unarchive(ownerId, archived)).toEqual({ ok: true });
    expect(await service.getDetail(ownerId, archived)).toMatchObject({ archived: false });
  });

  it("succeeds on an unlimited plan", async () => {
    const { ownerId, service, add } = await workspace("open");
    const id = await add("A");
    await add("B");
    await add("C");
    await service.archive(ownerId, id);
    expect(await service.unarchive(ownerId, id)).toEqual({ ok: true });
  });

  it("treats an already active customer as success without counting it", async () => {
    const { ownerId, service, add } = await workspace("tiny");
    const id = await add("One");
    await add("Two");
    expect(await service.unarchive(ownerId, id)).toEqual({ ok: true });
  });

  it("reports not found for a missing, malformed or foreign customer", async () => {
    const { ownerId, service } = await workspace("tiny");
    const other = await workspace("tiny");
    const foreign = await other.add("Theirs");
    for (const id of [new ObjectId().toHexString(), "nope", foreign]) {
      expect(await service.unarchive(ownerId, id)).toEqual({ ok: false, notFound: true });
    }
  });

  it("lets exactly the remaining capacity through when unarchives race at the limit", async () => {
    const ws = await workspace("tiny");
    const ids: string[] = [];
    for (const name of ["A", "B", "C"]) {
      const id = await ws.add(name);
      await ws.service.archive(ws.ownerId, id);
      ids.push(id);
    }
    await ws.add("Active");
    const results = await Promise.all(ids.map((id) => ws.service.unarchive(ws.ownerId, id)));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && "limitReached" in r)).toHaveLength(2);
    expect((await ws.service.listSummaries(ws.ownerId)).filter((c) => !c.archived)).toHaveLength(2);
  });

  it("does not touch a concurrent edit's updatedAt when it refuses", async () => {
    const { ownerId, service, store, archived } = await full();
    const before = await store.findOwned(archived, ownerId);
    expect(await service.unarchive(ownerId, archived)).toMatchObject({ ok: false, limitReached: {} });
    expect((await store.findOwned(archived, ownerId))?.updatedAt).toEqual(before?.updatedAt);
  });
});

describe("customers stay accessible over the limit", () => {
  it("lists, views, edits and archives when a downgrade leaves the workspace over its limit", async () => {
    const { ownerId, service, store, add } = await workspace("open");
    const id = await add("A");
    await add("B");
    await add("C");
    await store.setPlan(ownerId, "tiny");

    expect(await service.listSummaries(ownerId)).toHaveLength(3);
    expect(await service.list(ownerId)).toHaveLength(3);
    expect(await service.get(ownerId, id)).toMatchObject({ name: "A" });
    expect(await service.getDetail(ownerId, id)).toMatchObject({ archived: false });
    expect(await service.update(ownerId, id, { ...person("A"), name: "A2" })).toEqual({ ok: true });
    expect(await service.archive(ownerId, id)).toBe(true);
    expect((await service.create(ownerId, person("D"))).ok).toBe(false);
  });
});
