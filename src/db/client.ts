import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

// Serverless-friendly singleton with prepare: false for Supabase PgBouncer transaction pooler
const createDbClient = () => {
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is required");
  }
  const client = postgres(connectionString, { prepare: false, max: 1 });
  return drizzle(client, { schema });
};

type DbInstance = ReturnType<typeof createDbClient>;
const globalForDb = globalThis as unknown as { db?: DbInstance };

export const getDb = (): DbInstance => {
  if (!globalForDb.db) {
    globalForDb.db = createDbClient();
  }
  return globalForDb.db;
};
