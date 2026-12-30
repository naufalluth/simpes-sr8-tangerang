import { createClient } from "@libsql/client";
import fs from "node:fs";
import path from "node:path";

if (process.env.SKIP_DB_MIGRATE === "true") {
  console.log("[db:migrate] Skipped (SKIP_DB_MIGRATE=true).");
  process.exit(0);
}

const rawUrl = process.env.DATABASE_URL?.trim() || "file:./data/simpes.db";
const authToken = process.env.DATABASE_AUTH_TOKEN?.trim() || undefined;
const isLocalFile = rawUrl.startsWith("file:");

if (isLocalFile) {
  const filePath = rawUrl.slice("file:".length);
  const absPath = path.resolve(process.cwd(), filePath);
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
}

const MIGRATIONS = [
  `CREATE TABLE IF NOT EXISTS \`teaching_schedules\` (
    \`id\` text PRIMARY KEY NOT NULL,
    \`academic_year_id\` text NOT NULL,
    \`assignment_id\` text NOT NULL,
    \`day_of_week\` integer NOT NULL,
    \`slot_number\` integer NOT NULL,
    \`start_time\` text NOT NULL,
    \`end_time\` text NOT NULL,
    \`room_name\` text,
    \`source_app\` text DEFAULT 'simpes-core' NOT NULL,
    \`created_at\` integer NOT NULL,
    FOREIGN KEY (\`academic_year_id\`) REFERENCES \`academic_years\`(\`id\`) ON UPDATE no action ON DELETE restrict,
    FOREIGN KEY (\`assignment_id\`) REFERENCES \`teacher_subject_assignments\`(\`id\`) ON UPDATE no action ON DELETE cascade,
    CONSTRAINT "chk_teaching_day_of_week" CHECK("teaching_schedules"."day_of_week" BETWEEN 1 AND 6),
    CONSTRAINT "chk_teaching_slot_number" CHECK("teaching_schedules"."slot_number" >= 1),
    CONSTRAINT "chk_teaching_time_range" CHECK("teaching_schedules"."end_time" > "teaching_schedules"."start_time")
  );`,
  `CREATE INDEX IF NOT EXISTS \`idx_teaching_schedule_year_day\` ON \`teaching_schedules\` (\`academic_year_id\`,\`day_of_week\`,\`start_time\`);`,
  `CREATE INDEX IF NOT EXISTS \`idx_teaching_schedule_assignment\` ON \`teaching_schedules\` (\`assignment_id\`,\`day_of_week\`);`,
];

const targetLabel = isLocalFile ? "local SQLite" : "Turso remote";
console.log(`[db:migrate] Ensuring schema on ${targetLabel}...`);

const client = createClient({
  url: rawUrl,
  authToken,
});

try {
  for (const statement of MIGRATIONS) {
    await client.execute(statement);
  }

  // Additive column migration: teaching_schedules.slot_end
  const tableInfo = await client.execute("PRAGMA table_info(teaching_schedules);");
  const hasSlotEnd = tableInfo.rows.some((row) => row.name === "slot_end");
  if (!hasSlotEnd) {
    await client.execute("ALTER TABLE teaching_schedules ADD COLUMN slot_end integer;");
    console.log("[db:migrate] Added column teaching_schedules.slot_end");
  }

  console.log(`[db:migrate] OK — ${MIGRATIONS.length} idempotent DDL statements ensured on ${targetLabel}.`);
} catch (error) {
  console.error("[db:migrate] Failed to ensure schema:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  client.close();
}
