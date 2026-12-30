import { createClient } from "@libsql/client";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const FORMAT_ID = "simpes-sqlite-snapshot-v1";

const verifyArgIndex = process.argv.indexOf("--verify");
if (verifyArgIndex !== -1) {
  const targetFile = process.argv[verifyArgIndex + 1];
  if (!targetFile) {
    console.error("[db:backup] Usage: node scripts/backup-turso.mjs --verify <path-to-json.gz>");
    process.exit(1);
  }
  const absPath = path.resolve(process.cwd(), targetFile);
  if (!fs.existsSync(absPath)) {
    console.error(`[db:backup] File not found: ${absPath}`);
    process.exit(1);
  }
  const compressed = fs.readFileSync(absPath);
  const rawJson = zlib.gunzipSync(compressed).toString("utf8");
  const parsed = JSON.parse(rawJson);

  if (parsed?.format !== FORMAT_ID || !Array.isArray(parsed?.tables)) {
    console.error("[db:backup] Verification FAILED: invalid snapshot format.");
    process.exit(1);
  }

  const totalRows = parsed.tables.reduce(
    (sum, t) => sum + (typeof t?.rowCount === "number" ? t.rowCount : 0),
    0,
  );
  const sha256 = crypto.createHash("sha256").update(rawJson).digest("hex");
  console.log(
    `[db:backup] VERIFIED OK — tables=${parsed.tables.length} rows=${totalRows} compressed=${compressed.length}B sha256=${sha256.slice(0, 16)}…`,
  );
  process.exit(0);
}

const rawUrl = process.env.DATABASE_URL?.trim() || "file:./data/simpes.db";
const authToken = process.env.DATABASE_AUTH_TOKEN?.trim() || undefined;
const isLocalFile = rawUrl.startsWith("file:");
const targetMode = isLocalFile ? "local SQLite" : "Turso remote";

const backupDir = path.resolve(process.cwd(), "backups");
fs.mkdirSync(backupDir, { recursive: true });

const now = new Date();
const pad = (n) => String(n).padStart(2, "0");
const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}-${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`;
const outPath = path.join(backupDir, `simpes-backup-${stamp}.json.gz`);

const client = createClient({
  url: rawUrl,
  authToken,
});

try {
  console.log(`[db:backup] Starting snapshot from ${targetMode}...`);
  const tableList = await client.execute(
    "SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
  );

  const tables = [];
  let totalRows = 0;

  for (const row of tableList.rows) {
    const tableName = String(row.name);
    const tableSql = row.sql ? String(row.sql) : null;
    const escapedName = tableName.replace(/"/g, '""');
    const data = await client.execute(`SELECT * FROM "${escapedName}"`);
    tables.push({
      name: tableName,
      sql: tableSql,
      rowCount: data.rows.length,
      rows: data.rows,
    });
    totalRows += data.rows.length;
  }

  const payload = JSON.stringify(
    {
      format: FORMAT_ID,
      createdAtIso: now.toISOString(),
      targetMode,
      tables,
    },
    (_key, value) => {
      if (typeof value === "bigint") return value.toString();
      if (value instanceof Uint8Array) return Buffer.from(value).toString("base64");
      return value;
    },
  );

  const sha256 = crypto.createHash("sha256").update(payload).digest("hex");
  const compressed = zlib.gzipSync(Buffer.from(payload, "utf8"), { level: 9 });
  fs.writeFileSync(outPath, compressed);

  console.log(
    `[db:backup] OK — file=${path.relative(process.cwd(), outPath)} tables=${tables.length} rows=${totalRows} compressed=${compressed.length}B sha256=${sha256.slice(0, 16)}…`,
  );
} catch (error) {
  console.error(
    "[db:backup] Failed:",
    error instanceof Error ? error.message : error,
  );
  process.exitCode = 1;
} finally {
  client.close();
}
