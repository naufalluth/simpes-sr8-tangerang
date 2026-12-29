import fs from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

export const getDatabaseUrl = (): string => {
  return process.env.DATABASE_URL?.trim() || "file:./data/simpes.db";
};

const ensureLocalSqliteDirectory = (url: string) => {
  if (!url.startsWith("file:")) return;
  const filePath = url.slice("file:".length);
  if (!filePath || filePath === ":memory:") return;
  const dir = path.dirname(path.resolve(/*turbopackIgnore: true*/ process.cwd(), filePath));
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

const createDbClient = () => {
  const url = getDatabaseUrl();
  ensureLocalSqliteDirectory(url);

  const client = createClient({
    url,
    authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
  });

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
