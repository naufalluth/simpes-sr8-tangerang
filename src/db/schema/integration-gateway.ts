import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  inet,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "./identity-access";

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
