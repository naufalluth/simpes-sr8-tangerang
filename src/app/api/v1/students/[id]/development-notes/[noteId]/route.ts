import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { auditLogs, developmentNotes } from "@/db/schema";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { createSupabaseServerClient } from "@/modules/identity-access/infrastructure/supabase-server-client";
import { canMutateRecordInSimpesCore } from "@/modules/student-profile/domain/single-writer-policy";

const patchNoteSchema = z.object({
  followUpStatus: z.enum(["OPEN", "MONITORING", "RESOLVED"]),
});

export const PATCH = async (
  request: Request,
  context: { params: Promise<{ id: string; noteId: string }> },
) => {
  const { id: studentId, noteId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const parsed = patchNoteSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_FOLLOW_UP_STATUS" }, { status: 400 });
  }

  if (!process.env.DATABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return NextResponse.json({
      mode: "demo",
      noteId,
      followUpStatus: parsed.data.followUpStatus,
    });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const authContext = await loadUserAuthorizationContext(user.id);
  if (!authContext || !authContext.isActive) {
    return NextResponse.json({ error: "ACCOUNT_INACTIVE" }, { status: 401 });
  }

  const db = getDb();
  const [existing] = await db
    .select()
    .from(developmentNotes)
    .where(
      and(eq(developmentNotes.id, noteId), eq(developmentNotes.studentId, studentId)),
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "NOTE_NOT_FOUND" }, { status: 404 });
  }

  // Enforce Single Writer rule: reject edits to external records (e.g. app-msgc-bk)
  if (!canMutateRecordInSimpesCore(existing.sourceApp)) {
    return NextResponse.json(
      {
        error: "READ_ONLY_EXTERNAL_SOURCE",
        sourceApp: existing.sourceApp,
      },
      { status: 403 },
    );
  }

  const [updated] = await db
    .update(developmentNotes)
    .set({
      followUpStatus: parsed.data.followUpStatus,
      updatedAt: new Date(),
    })
    .where(eq(developmentNotes.id, noteId))
    .returning();

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: user.id,
    action: "DEVELOPMENT_NOTE_FOLLOWUP_UPDATED",
    entityType: "development_notes",
    entityId: noteId,
    metadata: { from: existing.followUpStatus, to: parsed.data.followUpStatus },
  });

  return NextResponse.json({ mode: "live", note: updated });
};
