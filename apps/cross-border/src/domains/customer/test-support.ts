import { MongoMemoryServer } from "mongodb-memory-server";

export function startMongo(): Promise<MongoMemoryServer> {
  return MongoMemoryServer.create();
}
