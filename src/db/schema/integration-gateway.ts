import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  inet,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "./identity-access";
import { students } from "./student-registry";

export const integrationClients = pgTable(
  "integration_clients",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 50 }).notNull().unique(),
    name: varchar("name", { length: 120 }).notNull(),
    connectionMode: varchar("connection_mode", { length: 20 })
      .notNull()
      .default("LOCAL_OUTBOUND"),
    rateLimitPerMin: integer("rate_limit_per_min").notNull().default(60),
    isActive: boolean("is_active").notNull().default(true),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      "chk_integration_connection_mode",
      sql`${t.connectionMode} IN ('LOCAL_OUTBOUND', 'CLOUD')`,
    ),
    check("chk_integration_rate_limit", sql`${t.rateLimitPerMin} >= 1`),
  ],
);

export const integrationApiKeys = pgTable("integration_api_keys", {
  id: uuid("id").defaultRandom().primaryKey(),
  clientId: uuid("client_id")
    .notNull()
    .references(() => integrationClients.id, { onDelete: "restrict" }),
  keyPrefix: varchar("key_prefix", { length: 20 }).notNull(),
  keyHash: varchar("key_hash", { length: 64 }).notNull().unique(),
  scopes: text("scopes").array().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  createdBy: uuid("created_by")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorType: varchar("actor_type", { length: 25 }).notNull(),
    actorId: uuid("actor_id"),
    action: varchar("action", { length: 80 }).notNull(),
    entityType: varchar("entity_type", { length: 50 }).notNull(),
    entityId: uuid("entity_id"),
    metadata: jsonb("metadata"),
    ipAddress: inet("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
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

export const webhookSubscriptions = pgTable("webhook_subscriptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  clientId: uuid("client_id")
    .notNull()
    .references(() => integrationClients.id, { onDelete: "restrict" }),
  targetUrl: text("target_url").notNull(),
  eventTypes: text("event_types").array().notNull(),
  signingSecret: varchar("signing_secret", { length: 128 }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const webhookOutbox = pgTable(
  "webhook_outbox",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventType: varchar("event_type", { length: 60 }).notNull(),
    payload: jsonb("payload").notNull(),
    status: varchar("status", { length: 20 }).notNull().default("PENDING"),
    attemptCount: integer("attempt_count").notNull().default(0),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).notNull().defaultNow(),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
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

export const notificationLogs = pgTable(
  "notification_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    triggerType: varchar("trigger_type", { length: 30 }).notNull(),
    triggerDate: date("trigger_date").notNull(),
    channel: varchar("channel", { length: 20 }).notNull(),
    recipient: varchar("recipient", { length: 150 }).notNull(),
    status: varchar("status", { length: 20 }).notNull().default("SENT"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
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
