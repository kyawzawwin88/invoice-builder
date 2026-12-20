import { CSV_JOB_EVENTS, MAX_MESSAGE_BYTES } from "./csv-job-contracts";
import { STALE_AFTER_MS, createCsvJobService } from "./csv-job-service";

const NOW = new Date("2026-03-01T10:00:00Z");

function setup(clock = NOW, callbackUrl = "https://app.test/api/webhooks/customer-csv") {
  const store = {
    create: vi.fn().mockResolvedValue("job1"),
    find: vi.fn(),
    claim: vi.fn().mockResolvedValue(true),
    finishImport: vi.fn(),
    finishExport: vi.fn().mockResolvedValue(true),
    fail: vi.fn(),
  };
  const customers = { importCustomers: vi.fn() };
  const publish = vi.fn().mockResolvedValue(undefined);
  const service = createCsvJobService({
    store,
    customers,
    publish,
    workerUrl: () => "https://worker.test/customers/csv",
    callbackUrl: () => callbackUrl,
    now: () => clock,
  });
  return { store, customers, publish, service };
}

describe("startImport", () => {
  it("creates a job for the owner and queues the file with the mapping", async () => {
    const { store, publish, service } = setup();
    expect(await service.startImport("u1", "Name\nAcme\n", ["name"])).toEqual({ ok: true, jobId: "job1" });
    expect(store.create).toHaveBeenCalledWith("u1", "import", NOW);
    const [destination, body] = publish.mock.calls[0];
    expect(destination).toBe("https://worker.test/customers/csv");
    expect(JSON.parse(body)).toEqual({
      event: CSV_JOB_EVENTS.importRequested,
      jobId: "job1",
      ownerId: "u1",
      callbackUrl: "https://app.test/api/webhooks/customer-csv",
      csv: "Name\nAcme\n",
      mapping: ["name"],
    });
  });

  it("fails the job up front when the event would exceed the queue limit", async () => {
    const { store, publish, service } = setup();
    const result = await service.startImport("u1", "x".repeat(MAX_MESSAGE_BYTES), ["name"]);
    expect(result).toEqual({ ok: false, error: "The file is too large to import. Split it into smaller files." });
    expect(publish).not.toHaveBeenCalled();
    expect(store.fail).toHaveBeenCalledWith("job1", "u1", expect.stringContaining("too large"), NOW);
  });

  it("fails the job with a fixed message and queues nothing when the callback URL is not a URL", async () => {
    const { store, publish, service } = setup(NOW, "not a url");
    const result = await service.startImport("u1", "Name\nAcme\n", ["name"]);
    expect(result).toEqual({ ok: false, error: "The job could not be started. Try again." });
    expect(publish).not.toHaveBeenCalled();
    expect(store.fail).toHaveBeenCalledWith("job1", "u1", "The job could not be started. Try again.", NOW);
  });

  it("fails the job without leaking the cause when QStash refuses", async () => {
    const { store, publish, service } = setup();
    publish.mockRejectedValue(new Error("QStash rejected the event (HTTP 401) token=secret"));
    const result = await service.startImport("u1", "Name\nAcme\n", ["name"]);
    expect(result).toEqual({ ok: false, error: "The job could not be queued. Try again." });
    expect(store.fail).toHaveBeenCalledWith("job1", "u1", "The job could not be queued. Try again.", NOW);
  });
});

describe("startExport", () => {
  const customers = [{ name: "Acme", billingEmail: "", address: "", taxId: "", currency: "USD", tags: [], archived: false, created: "" }];

  it("queues the customers for the owner", async () => {
    const { store, publish, service } = setup();
    expect(await service.startExport("u1", customers)).toEqual({ ok: true, jobId: "job1" });
    expect(store.create).toHaveBeenCalledWith("u1", "export", NOW);
    expect(JSON.parse(publish.mock.calls[0][1])).toMatchObject({ event: CSV_JOB_EVENTS.exportRequested, ownerId: "u1", customers });
  });

  it("fails the job up front when there are too many customers for one message", async () => {
    const { store, publish, service } = setup();
    const big = Array.from({ length: 3000 }, () => ({ ...customers[0], name: "n".repeat(400) }));
    const result = await service.startExport("u1", big);
    expect(result).toEqual({ ok: false, error: expect.stringContaining("too many customers") });
    expect(publish).not.toHaveBeenCalled();
    expect(store.fail).toHaveBeenCalledOnce();
  });

  it("fails the job when QStash refuses", async () => {
    const { publish, service, store } = setup();
    publish.mockRejectedValue(new Error("down"));
    expect(await service.startExport("u1", customers)).toEqual({ ok: false, error: "The job could not be queued. Try again." });
    expect(store.fail).toHaveBeenCalledOnce();
  });
});

describe("status", () => {
  const base = { _id: "x", ownerId: "u1", kind: "import", status: "queued", createdAt: NOW, updatedAt: NOW };

  it("is null for a job the owner does not have", async () => {
    const { store, service } = setup();
    store.find.mockResolvedValue(null);
    expect(await service.status("u1", "nope")).toBeNull();
    expect(store.find).toHaveBeenCalledWith("nope", "u1");
  });

  it("returns an open job as is", async () => {
    const { store, service } = setup();
    store.find.mockResolvedValue(base);
    expect(await service.status("u1", "j")).toEqual({ id: "j", kind: "import", status: "queued" });
  });

  it("returns the import result with its skipped rows", async () => {
    const { store, service } = setup();
    const skipped = [{ row: 3, name: "", billingEmail: "", status: "invalid", reasons: ["Name is required"] }];
    store.find.mockResolvedValue({ ...base, status: "finished", created: 2, skipped });
    expect(await service.status("u1", "j")).toEqual({ id: "j", kind: "import", status: "finished", created: 2, skipped });
  });

  it("returns the export file as base64", async () => {
    const { store, service } = setup();
    store.find.mockResolvedValue({ ...base, kind: "export", status: "finished", csv: { buffer: Buffer.from("Name\r\n") } });
    expect(await service.status("u1", "j")).toMatchObject({ kind: "export", status: "finished", csvBase64: Buffer.from("Name\r\n").toString("base64") });
  });

  it("returns a failure with its message", async () => {
    const { store, service } = setup();
    store.find.mockResolvedValue({ ...base, status: "failed", failureMessage: "The file could not be read" });
    expect(await service.status("u1", "j")).toEqual({ id: "j", kind: "import", status: "failed", failureMessage: "The file could not be read" });
  });

  it.each(["queued", "applying"] as const)("shows a %s job that has run too long as failed", async (status) => {
    const later = new Date(NOW.getTime() + STALE_AFTER_MS + 1);
    const { store, service } = setup(later);
    store.find.mockResolvedValue({ ...base, status });
    expect(await service.status("u1", "j")).toEqual({ id: "j", kind: "import", status: "failed", failureMessage: "The job took too long. Try again." });
  });

  it("leaves a finished job alone however old it is", async () => {
    const later = new Date(NOW.getTime() + STALE_AFTER_MS * 10);
    const { store, service } = setup(later);
    store.find.mockResolvedValue({ ...base, status: "finished", created: 1, skipped: [] });
    expect(await service.status("u1", "j")).toMatchObject({ status: "finished" });
  });
});

describe("applyCallback", () => {
  const rows = [{ name: "Acme" }, { name: "" }] as never[];
  const parsed = { event: CSV_JOB_EVENTS.importParsed, jobId: "j1", ownerId: "u1", rows } as never;

  it("applies parsed rows once with the owner's service rules and keeps only skipped rows", async () => {
    const { store, customers, service } = setup();
    const skipped = { row: 3, name: "", billingEmail: "", status: "invalid", reasons: ["Name is required"] };
    customers.importCustomers.mockResolvedValue({ created: 1, rows: [{ ...skipped, row: 2, status: "valid" }, skipped] });
    await service.applyCallback(parsed);
    expect(store.claim).toHaveBeenCalledWith("j1", "u1", "import", NOW);
    expect(customers.importCustomers).toHaveBeenCalledWith("u1", rows);
    expect(store.finishImport).toHaveBeenCalledWith("j1", "u1", 1, [skipped], NOW);
  });

  it("does nothing for a duplicate or unknown delivery", async () => {
    const { store, customers, service } = setup();
    store.claim.mockResolvedValue(false);
    await service.applyCallback(parsed);
    expect(customers.importCustomers).not.toHaveBeenCalled();
    expect(store.finishImport).not.toHaveBeenCalled();
    expect(store.fail).not.toHaveBeenCalled();
  });

  it("fails the job without leaking the cause when applying the rows throws", async () => {
    const { store, customers, service } = setup();
    customers.importCustomers.mockRejectedValue(new Error("E11000 duplicate key mongodb://secret"));
    await service.applyCallback(parsed);
    expect(store.fail).toHaveBeenCalledWith("j1", "u1", "The import could not be completed. Try again.", NOW);
    expect(store.finishImport).not.toHaveBeenCalled();
  });

  it("stores a generated export for the owner's queued export", async () => {
    const { store, service } = setup();
    await service.applyCallback({ event: CSV_JOB_EVENTS.exportGenerated, jobId: "j2", ownerId: "u1", csvBase64: Buffer.from("Name\r\n").toString("base64") });
    expect(store.finishExport).toHaveBeenCalledWith("j2", "u1", Buffer.from("Name\r\n"), NOW);
  });

  it.each([CSV_JOB_EVENTS.importFailed, CSV_JOB_EVENTS.exportFailed] as const)("fails the job with the worker's reason on %s", async (event) => {
    const { store, service } = setup();
    await service.applyCallback({ event, jobId: "j3", ownerId: "u1", reason: "The file could not be read" });
    expect(store.fail).toHaveBeenCalledWith("j3", "u1", "The file could not be read", NOW);
  });

  it("uses the real clock by default", async () => {
    const { store } = setup();
    const service = createCsvJobService({ store, customers: { importCustomers: vi.fn() }, publish: vi.fn(), workerUrl: () => "w", callbackUrl: () => "c" });
    await service.applyCallback({ event: CSV_JOB_EVENTS.importFailed, jobId: "j", ownerId: "u1", reason: "r" });
    expect(store.fail.mock.calls[0][3]).toBeInstanceOf(Date);
  });
});
