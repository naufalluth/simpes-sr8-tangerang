import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { academicYears, classrooms } from "@/db/schema";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";

export const GET = async () => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const db = getDb();
  const [activeYear] = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1);

  if (!activeYear) {
    return NextResponse.json({ classrooms: [] });
  }

  const rows = await db
    .select({
      id: classrooms.id,
      name: classrooms.name,
      gradeLevel: classrooms.gradeLevel,
    })
    .from(classrooms)
    .where(eq(classrooms.academicYearId, activeYear.id))
    .orderBy(asc(classrooms.gradeLevel), asc(classrooms.name));

  return NextResponse.json({ classrooms: rows });
};
