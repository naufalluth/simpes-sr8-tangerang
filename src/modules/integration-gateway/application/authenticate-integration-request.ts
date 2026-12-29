import { and, eq, gt, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { auditLogs, integrationApiKeys, integrationClients } from "@/db/schema";
import { hashApiKey, hasRequiredScope } from "../domain/api-key-policy";

export interface AuthenticatedIntegrationClient {
  mode: "demo" | "live";
  clientId: string;
  clientCode: string;
  apiKeyId: string;
  scopes: string[];
}

export type IntegrationAuthResult =
  | { ok: true; client: AuthenticatedIntegrationClient }
  | { ok: false; response: NextResponse };

// Lightweight sliding-window rate limiter per API key hash
const rateWindowMap = new Map<string, number[]>();

const checkRateLimit = (keyIdentifier: string, limitPerMin: number): boolean => {
  const now = Date.now();
  const windowStart = now - 60_000;
  const timestamps = (rateWindowMap.get(keyIdentifier) ?? []).filter((t) => t > windowStart);
  if (timestamps.length >= limitPerMin) {
    rateWindowMap.set(keyIdentifier, timestamps);
    return false;
  }
  timestamps.push(now);
  rateWindowMap.set(keyIdentifier, timestamps);
  return true;
};

const extractRawApiKey = (request: Request): string | null => {
  const authHeader = request.headers.get("authorization");
  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }
  return request.headers.get("x-api-key")?.trim() ?? null;
};

export const authenticateIntegrationRequest = async (
  request: Request,
  requiredScope: string,
): Promise<IntegrationAuthResult> => {
  const rawKey = extractRawApiKey(request);
  if (!rawKey) {
    return {
      ok: false,
      response: NextResponse.json({ error: "MISSING_API_KEY" }, { status: 401 }),
    };
  }

  // Local demo mode when DB env is not configured
  if (!process.env.DATABASE_URL) {
    if (!checkRateLimit(rawKey, 60)) {
      return {
        ok: false,
        response: NextResponse.json({ error: "RATE_LIMIT_EXCEEDED" }, { status: 429 }),
      };
    }
    const demoCode = rawKey.includes("kurikulum")
      ? "app-kurikulum"
      : rawKey.includes("kesiswaan")
        ? "app-kesiswaan"
        : "app-msgc-bk";
    return {
      ok: true,
      client: {
        mode: "demo",
        clientId: "00000000-0000-4000-a000-999999999999",
        clientCode: demoCode,
        apiKeyId: "00000000-0000-4000-a000-888888888888",
        scopes: [requiredScope],
      },
    };
  }

  const keyHash = hashApiKey(rawKey);
  const db = getDb();
  const now = new Date();

  const [row] = await db
    .select({
      apiKeyId: integrationApiKeys.id,
      scopes: integrationApiKeys.scopes,
      clientId: integrationClients.id,
      clientCode: integrationClients.code,
      isActive: integrationClients.isActive,
      rateLimitPerMin: integrationClients.rateLimitPerMin,
    })
    .from(integrationApiKeys)
    .innerJoin(integrationClients, eq(integrationClients.id, integrationApiKeys.clientId))
    .where(
      and(
        eq(integrationApiKeys.keyHash, keyHash),
        isNull(integrationApiKeys.revokedAt),
        gt(integrationApiKeys.expiresAt, now),
      ),
    )
    .limit(1);

  if (!row || !row.isActive) {
    return {
      ok: false,
      response: NextResponse.json({ error: "INVALID_OR_REVOKED_API_KEY" }, { status: 401 }),
    };
  }

  if (!checkRateLimit(keyHash, row.rateLimitPerMin)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "RATE_LIMIT_EXCEEDED" }, { status: 429 }),
    };
  }

  const userAgent = request.headers.get("user-agent") ?? null;

  if (!hasRequiredScope(row.scopes, requiredScope)) {
    await db.insert(auditLogs).values({
      actorType: "INTEGRATION_CLIENT",
      actorId: row.clientId,
      action: "SCOPE_DENIED",
      entityType: "integration_api",
      metadata: { clientCode: row.clientCode, requiredScope, grantedScopes: row.scopes },
      userAgent,
    });
    return {
      ok: false,
      response: NextResponse.json(
        { error: "FORBIDDEN_INSUFFICIENT_SCOPE", requiredScope },
        { status: 403 },
      ),
    };
  }

  await db
    .update(integrationApiKeys)
    .set({ lastUsedAt: now })
    .where(eq(integrationApiKeys.id, row.apiKeyId));

  return {
    ok: true,
    client: {
      mode: "live",
      clientId: row.clientId,
      clientCode: row.clientCode,
      apiKeyId: row.apiKeyId,
      scopes: row.scopes,
    },
  };
};
