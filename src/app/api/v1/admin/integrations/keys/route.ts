import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { auditLogs, integrationApiKeys, integrationClients } from "@/db/schema";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";
import { generateIntegrationApiKey } from "@/modules/integration-gateway/domain/api-key-policy";

const issueKeySchema = z.object({
  clientCode: z.enum(["app-msgc-bk", "app-kurikulum", "app-kesiswaan"]),
  scopes: z.array(z.string().min(3)).min(1),
  expiresInDays: z.number().int().min(7).max(365).default(90),
});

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
  const [client] = await db
    .select()
    .from(integrationClients)
    .where(eq(integrationClients.code, parsed.data.clientCode))
    .limit(1);

  if (!client) {
    return NextResponse.json({ error: "INTEGRATION_CLIENT_NOT_FOUND" }, { status: 404 });
  }

  await db
    .update(integrationClients)
    .set({ isActive: true })
    .where(eq(integrationClients.id, client.id));

  await db.insert(integrationApiKeys).values({
    clientId: client.id,
    keyPrefix,
    keyHash,
    scopes: parsed.data.scopes,
    expiresAt,
    createdBy: guard.userId,
  });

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
    clientCode: client.code,
    rawKey,
    keyPrefix,
    scopes: parsed.data.scopes,
    expiresAtIso: expiresAt.toISOString(),
    notice: "Simpan API Key ini sekarang — kunci penuh hanya ditampilkan satu kali.",
  });
};
