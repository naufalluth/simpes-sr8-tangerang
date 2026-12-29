import crypto from "node:crypto";
import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { users } from "./identity-access";
import { students } from "./student-registry";

const uuidPk = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

const nowTs = (colName: string) =>
  integer(colName, { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date());

export const integrationClients = sqliteTable(
  "integration_clients",
  {
    id: uuidPk(),
    code: text("code").notNull().unique(),
    name: text("name").notNull(),
    connectionMode: text("connection_mode").notNull().default("LOCAL_OUTBOUND"),
    rateLimitPerMin: integer("rate_limit_per_min").notNull().default(60),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: nowTs("created_at"),
  },
  (t) => [
    check(
      "chk_integration_connection_mode",
      sql`${t.connectionMode} IN ('LOCAL_OUTBOUND', 'CLOUD')`,
    ),
    check("chk_integration_rate_limit", sql`${t.rateLimitPerMin} >= 1`),
  ],
);

export const integrationApiKeys = sqliteTable("integration_api_keys", {
  id: uuidPk(),
  clientId: text("client_id")
    .notNull()
    .references(() => integrationClients.id, { onDelete: "restrict" }),
  keyPrefix: text("key_prefix").notNull(),
  keyHash: text("key_hash").notNull().unique(),
  scopes: text("scopes", { mode: "json" }).$type<string[]>().notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  revokedAt: integer("revoked_at", { mode: "timestamp_ms" }),
  lastUsedAt: integer("last_used_at", { mode: "timestamp_ms" }),
  createdBy: text("created_by")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  createdAt: nowTs("created_at"),
});

export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: uuidPk(),
    actorType: text("actor_type").notNull(),
    actorId: text("actor_id"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    metadata: text("metadata", { mode: "json" }).$type<Record<string, unknown>>(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: nowTs("created_at"),
  },
  (t) => [
    check(
      "chk_audit_actor_type",
      sql`${t.actorType} IN ('USER', 'INTEGRATION_CLIENT', 'SYSTEM')`,
    ),
    index("idx_audit_created_at").on(t.createdAt),
    index("idx_audit_entity").on(t.entityType, t.entityId),
    index("idx_audit_actor").on(t.actorType, t.actorId),
  ],
);

export const webhookSubscriptions = sqliteTable("webhook_subscriptions", {
  id: uuidPk(),
  clientId: text("client_id")
    .notNull()
    .references(() => integrationClients.id, { onDelete: "restrict" }),
  targetUrl: text("target_url").notNull(),
  eventTypes: text("event_types", { mode: "json" }).$type<string[]>().notNull(),
  signingSecret: text("signing_secret").notNull(),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: nowTs("created_at"),
});

export const webhookOutbox = sqliteTable(
  "webhook_outbox",
  {
    id: uuidPk(),
    eventType: text("event_type").notNull(),
    payload: text("payload", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
    status: text("status").notNull().default("PENDING"),
    attemptCount: integer("attempt_count").notNull().default(0),
    nextAttemptAt: nowTs("next_attempt_at"),
    lastError: text("last_error"),
    createdAt: nowTs("created_at"),
    deliveredAt: integer("delivered_at", { mode: "timestamp_ms" }),
  },
  (t) => [
    check(
      "chk_webhook_outbox_status",
      sql`${t.status} IN ('PENDING', 'DELIVERED', 'FAILED')`,
    ),
    index("idx_webhook_outbox_pending")
      .on(t.nextAttemptAt)
      .where(sql`${t.status} = 'PENDING'`),
  ],
);

export const notificationLogs = sqliteTable(
  "notification_logs",
  {
    id: uuidPk(),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    triggerType: text("trigger_type").notNull(),
    triggerDate: text("trigger_date").notNull(),
    channel: text("channel").notNull(),
    recipient: text("recipient").notNull(),
    status: text("status").notNull().default("SENT"),
    createdAt: nowTs("created_at"),
  },
  (t) => [
    check(
      "chk_notif_trigger_type",
      sql`${t.triggerType} IN ('ABSENT_DAILY', 'RISK_HIGH_14D')`,
    ),
    check("chk_notif_channel", sql`${t.channel} IN ('EMAIL', 'WHATSAPP', 'LOG')`),
    uniqueIndex("uq_notification_daily_dedup").on(
      t.studentId,
      t.triggerType,
      t.triggerDate,
    ),
  ],
);
