import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { auditLogs, integrationApiKeys, integrationClients } from "@/db/schema";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";
import { generateIntegrationApiKey } from "@/modules/integration-gateway/domain/api-key-policy";

const CLIENT_DEFAULTS = {
  "app-msgc-bk": {
    name: "MSGC BK Lokal (Outbound HTTPS)",
    connectionMode: "LOCAL_OUTBOUND" as const,
  },
  "app-kurikulum": {
    name: "Aplikasi Wakasek Kurikulum",
    connectionMode: "CLOUD" as const,
  },
  "app-kesiswaan": {
    name: "Aplikasi Wakasek Kesiswaan",
    connectionMode: "CLOUD" as const,
  },
};

const issueKeySchema = z.object({
  clientCode: z.enum(["app-msgc-bk", "app-kurikulum", "app-kesiswaan"]),
  scopes: z.array(z.string().min(3)).min(1),
  expiresInDays: z.number().int().min(7).max(365).default(90),
});

export const GET = async () => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  if (guard.mode === "demo") {
    return NextResponse.json({ keys: [] });
  }

  const db = getDb();
  const rows = await db
    .select({
      id: integrationApiKeys.id,
      clientCode: integrationClients.code,
      clientName: integrationClients.name,
      keyPrefix: integrationApiKeys.keyPrefix,
      scopes: integrationApiKeys.scopes,
      expiresAt: integrationApiKeys.expiresAt,
      revokedAt: integrationApiKeys.revokedAt,
      lastUsedAt: integrationApiKeys.lastUsedAt,
      createdAt: integrationApiKeys.createdAt,
    })
    .from(integrationApiKeys)
    .innerJoin(integrationClients, eq(integrationClients.id, integrationApiKeys.clientId))
    .orderBy(desc(integrationApiKeys.createdAt));

  return NextResponse.json({
    keys: rows.map((r) => ({
      id: r.id,
      clientCode: r.clientCode,
      clientName: r.clientName,
      keyPrefix: r.keyPrefix,
      scopes: r.scopes,
      expiresAtIso: r.expiresAt.toISOString(),
      revokedAtIso: r.revokedAt ? r.revokedAt.toISOString() : null,
      lastUsedAtIso: r.lastUsedAt ? r.lastUsedAt.toISOString() : null,
      createdAtIso: r.createdAt.toISOString(),
    })),
  });
};

export const POST = async (request: Request) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = issueKeySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_API_KEY_REQUEST" }, { status: 400 });
  }

  const { rawKey, keyPrefix, keyHash } = generateIntegrationApiKey();
  const expiresAt = new Date(Date.now() + parsed.data.expiresInDays * 24 * 60 * 60 * 1000);

  if (guard.mode === "demo") {
    return NextResponse.json({
      mode: "demo",
      clientCode: parsed.data.clientCode,
      rawKey,
      keyPrefix,
      scopes: parsed.data.scopes,
      expiresAtIso: expiresAt.toISOString(),
      notice: "Simpan API Key ini sekarang — kunci penuh tidak akan ditampilkan lagi.",
    });
  }

  const db = getDb();
  let [client] = await db
    .select()
    .from(integrationClients)
    .where(eq(integrationClients.code, parsed.data.clientCode))
    .limit(1);

  if (!client) {
    const defaults = CLIENT_DEFAULTS[parsed.data.clientCode];
    const [created] = await db
      .insert(integrationClients)
      .values({
        code: parsed.data.clientCode,
        name: defaults.name,
        connectionMode: defaults.connectionMode,
        rateLimitPerMin: 60,
        isActive: true,
        createdBy: guard.userId,
      })
      .returning();
    client = created;
  } else {
    await db
      .update(integrationClients)
      .set({ isActive: true })
      .where(eq(integrationClients.id, client.id));
  }

  const [insertedKey] = await db
    .insert(integrationApiKeys)
    .values({
      clientId: client.id,
      keyPrefix,
      keyHash,
      scopes: parsed.data.scopes,
      expiresAt,
      createdBy: guard.userId,
    })
    .returning();

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "API_KEY_ISSUED",
    entityType: "integration_clients",
    entityId: client.id,
    metadata: { clientCode: client.code, keyPrefix, scopes: parsed.data.scopes },
  });

  return NextResponse.json({
    mode: "live",
    id: insertedKey.id,
    clientCode: client.code,
    rawKey,
    keyPrefix,
    scopes: parsed.data.scopes,
    expiresAtIso: expiresAt.toISOString(),
    notice: "Simpan API Key ini sekarang — kunci penuh hanya ditampilkan satu kali.",
  });
};

export const DELETE = async (request: Request) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const id = new URL(request.url).searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "MISSING_API_KEY_ID" }, { status: 400 });
  }

  if (guard.mode === "demo") {
    return NextResponse.json({ ok: true, id });
  }

  const db = getDb();
  const [existing] = await db
    .select({ id: integrationApiKeys.id, keyPrefix: integrationApiKeys.keyPrefix })
    .from(integrationApiKeys)
    .where(eq(integrationApiKeys.id, id))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "API_KEY_NOT_FOUND" }, { status: 404 });
  }

  await db
    .update(integrationApiKeys)
    .set({ revokedAt: new Date() })
    .where(eq(integrationApiKeys.id, id));

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "API_KEY_REVOKED",
    entityType: "integration_api_keys",
    entityId: id,
    metadata: { keyPrefix: existing.keyPrefix },
  });

  return NextResponse.json({ ok: true, id });
};
