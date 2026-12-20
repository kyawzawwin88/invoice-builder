import { MongoClient } from "mongodb";
import type { MongoMemoryServer } from "mongodb-memory-server";
import { createRecordingNotifier } from "@invoice-builder/nextjs-notification";
import { STATEMENT_EVENTS } from "./contracts";
import { createStatementService, type StatementSubject } from "./service";
import { createStatementStore } from "./store";
import { startMongo, subject } from "./test-support";

export const generatedEvent = (statementId: string, ownerId = "u1", pdf = "JVBERi0x") =>
  ({ event: STATEMENT_EVENTS.generated, statementId, ownerId, pdfBase64: pdf }) as const;
export const failedEvent = (statementId: string, ownerId = "u1") =>
  ({ event: STATEMENT_EVENTS.failed, statementId, ownerId, reason: "Could not render" }) as const;

/** What a test can change between calls to the service; reset before every test. */
const initialState = () => ({
  clock: new Date("2026-03-01T10:00:00Z"),
  publishError: null as Error | null,
  notifier: createRecordingNotifier(),
  notifierError: null as Error | null,
  subjects: {
    "u1/c1": subject(),
    "u2/c2": subject({ customerName: "Other Co" }),
  } as Record<string, StatementSubject | null>,
  /** Runs once, while the service loads the customer. */
  onLoad: null as (() => Promise<unknown>) | null,
});

/** Starts MongoDB for the test file and builds services on fake queue, mail and clock. */
export function setupStatementService() {
  let server: MongoMemoryServer;
  let client: MongoClient;
  let counter = 0;
  const state = initialState();
  const published: { destination: string; body: Record<string, unknown> }[] = [];

  beforeAll(async () => {
    server = await startMongo();
    client = await new MongoClient(server.getUri()).connect();
  });

  afterAll(async () => {
    await client.close();
    await server.stop();
  });

  beforeEach(() => {
    Object.assign(state, initialState());
    published.length = 0;
  });

  const createStore = () => createStatementStore(client.db(`statement_service_${counter++}`));

  const build = () =>
    createStatementService({
      store: createStore(),
      loadSubject: async (ownerId, customerId) => {
        const hook = state.onLoad;
        state.onLoad = null;
        await hook?.();
        return state.subjects[`${ownerId}/${customerId}`] ?? null;
      },
      publish: async (destination, body) => {
        if (state.publishError) {
          throw state.publishError;
        }
        published.push({ destination, body: JSON.parse(body) });
      },
      workerUrl: () => "https://worker.test/statements/pdf",
      callbackUrl: () => "https://app.test/api/webhooks/statements",
      notifier: () => {
        if (state.notifierError) {
          throw state.notifierError;
        }
        return state.notifier;
      },
      now: () => state.clock,
    });

  /** A service whose customer u1/c1 already has a generated statement. */
  async function generated() {
    const service = build();
    await service.generate("u1", "c1");
    const id = published[0].body.statementId as string;
    await service.applyCallback(generatedEvent(id));
    return { service, id };
  }

  return { state, published, createStore, build, generated };
}
