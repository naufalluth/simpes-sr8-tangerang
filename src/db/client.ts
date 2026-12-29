import fs from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

export const getDatabaseUrl = (): string => {
  return process.env.DATABASE_URL?.trim() || "file:./data/simpes.db";
};

const resolveSqliteClientUrl = (rawUrl: string): string => {
  if (!rawUrl.startsWith("file:")) return rawUrl;
  const filePath = rawUrl.slice("file:".length);
  if (!filePath || filePath === ":memory:") return rawUrl;

  const absPath = path.resolve(/*turbopackIgnore: true*/ process.cwd(), filePath);
  const dir = path.dirname(absPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return `file:${absPath}`;
};

const createDbClient = () => {
  const url = resolveSqliteClientUrl(getDatabaseUrl());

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
