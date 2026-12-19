import { MongoServerError, type Db, type ObjectId } from "mongodb";

export interface UserDoc {
  _id: ObjectId;
  emailIndex: string;
  emailCipher: string;
  passwordHash: string;
  createdAt: Date;
  /** Last app the user chose; unvalidated here, the service checks it against the catalogue. */
  selectedApp?: string;
}

export interface SessionDoc {
  _id: ObjectId;
  tokenHash: string;
  userId: ObjectId;
  createdAt: Date;
  expiresAt: Date;
}

const DUPLICATE_KEY = 11000;

export function createAuthStore(db: Db) {
  const users = db.collection<Omit<UserDoc, "_id">>("users");
  const sessions = db.collection<Omit<SessionDoc, "_id">>("sessions");

  return {
    async ensureIndexes(): Promise<void> {
      await users.createIndex({ emailIndex: 1 }, { unique: true }, undefined);
      await sessions.createIndex({ tokenHash: 1 }, { unique: true }, undefined);
      await sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }, undefined);
    },

    /** Returns the new user id, or null when the email blind index already exists. */
    async insertUser(user: Omit<UserDoc, "_id">): Promise<ObjectId | null> {
      try {
        return (await users.insertOne(user)).insertedId;
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) {
          return null;
        }
        throw error;
      }
    },

    findUserByEmailIndex(emailIndex: string): Promise<UserDoc | null> {
      return users.findOne({ emailIndex }) as Promise<UserDoc | null>;
    },

    findUserById(id: ObjectId): Promise<UserDoc | null> {
      return users.findOne({ _id: id }) as Promise<UserDoc | null>;
    },

    async setSelectedApp(id: ObjectId, selectedApp: string): Promise<void> {
      await users.updateOne({ _id: id }, { $set: { selectedApp } });
    },

    async insertSession(session: Omit<SessionDoc, "_id">): Promise<void> {
      await sessions.insertOne(session);
    },

    findSessionByTokenHash(tokenHash: string): Promise<SessionDoc | null> {
      return sessions.findOne({ tokenHash }) as Promise<SessionDoc | null>;
    },

    async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
      await sessions.deleteOne({ tokenHash });
    },
  };
}

export type AuthStore = ReturnType<typeof createAuthStore>;
