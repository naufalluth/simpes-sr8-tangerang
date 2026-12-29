import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { auditLogs } from "@/db/schema";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";

const DEMO_AUDIT_LOGS = [
  {
    id: "log-1",
    actorType: "INTEGRATION_CLIENT",
    action: "EXTERNAL_DEVELOPMENT_NOTES_BATCH",
    entityType: "development_notes",
    metadata: { sourceApp: "app-msgc-bk", upsertedCount: 4, rejectedCount: 0 },
    createdAtIso: "2026-12-29T08:40:00.000Z",
  },
  {
    id: "log-2",
    actorType: "USER",
    action: "QR_CARD_REVOKED_REISSUED",
    entityType: "student_qr_cards",
    metadata: { previousVersion: 1, nextVersion: 2, reason: "Kartu hilang di area asrama" },
    createdAtIso: "2026-12-29T08:15:00.000Z",
  },
  {
    id: "log-3",
    actorType: "INTEGRATION_CLIENT",
    action: "SCOPE_DENIED",
    entityType: "integration_api",
    metadata: { clientCode: "app-kurikulum", requiredScope: "development_notes:write" },
    createdAtIso: "2026-12-29T07:55:00.000Z",
  },
  {
    id: "log-4",
    actorType: "USER",
    action: "SHIFT_SUBSTITUTION_CREATED",
    entityType: "shift_substitutions",
    metadata: { shiftCode: "SHIFT_2", substitutionDate: "2026-12-29" },
    createdAtIso: "2026-12-29T07:10:00.000Z",
  },
];

export const GET = async (request: Request) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const actionFilter = searchParams.get("action")?.trim() ?? "";

  if (guard.mode === "demo") {
    const filtered = actionFilter
      ? DEMO_AUDIT_LOGS.filter((l) => l.action === actionFilter)
      : DEMO_AUDIT_LOGS;
    return NextResponse.json({ mode: "demo", logs: filtered });
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(auditLogs)
    .where(actionFilter ? eq(auditLogs.action, actionFilter) : undefined)
    .orderBy(desc(auditLogs.createdAt))
    .limit(50);

  return NextResponse.json({
    mode: "live",
    logs: rows.map((r) => ({
      id: r.id,
      actorType: r.actorType,
      action: r.action,
      entityType: r.entityType,
      metadata: r.metadata,
      createdAtIso: r.createdAt.toISOString(),
    })),
  });
};
