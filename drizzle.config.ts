import { defineConfig } from "drizzle-kit";

const dbUrl = process.env.DATABASE_URL || "file:./data/simpes.db";
const isRemoteLibsql = dbUrl.startsWith("libsql://") || dbUrl.startsWith("https://");

export default defineConfig({
  schema: "./src/db/schema/index.ts",
  out: "./src/db/migrations",
  dialect: isRemoteLibsql ? "turso" : "sqlite",
  dbCredentials: isRemoteLibsql
    ? {
        url: dbUrl,
        authToken: process.env.DATABASE_AUTH_TOKEN,
      }
    : {
        url: dbUrl,
      },
  strict: true,
  verbose: true,
});
