import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { students } from "@/db/schema";
import {
  createParentSessionToken,
  normalizeBirthDate,
  PARENT_SESSION_COOKIE_NAME,
} from "@/modules/identity-access/domain/parent-session-token";
import { DEMO_STUDENTS } from "@/modules/student-registry/domain/demo-students";

const ParentLoginSchema = z.object({
  nisn: z.string().trim().min(5).max(20),
  birthDate: z.string().trim().min(8).max(20),
  rememberMe: z.boolean().optional().default(true),
});

// Simple per-instance failed attempt guard (5 failures / 15 min per key)
const failedAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

const isRateLimited = (key: string): boolean => {
  const now = Date.now();
  const entry = failedAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    failedAttempts.delete(key);
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
};

const recordFailure = (key: string) => {
  const now = Date.now();
  const entry = failedAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    failedAttempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
};

export const POST = async (request: Request) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const parsed = ParentLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "NISN dan tanggal lahir wajib diisi dengan format yang benar." },
      { status: 400 },
    );
  }

  const normalizedDate = normalizeBirthDate(parsed.data.birthDate);
  if (!normalizedDate) {
    return NextResponse.json(
      { error: "Format tanggal lahir tidak valid." },
      { status: 400 },
    );
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const rateKey = `${ip}:${parsed.data.nisn}`;

  if (isRateLimited(rateKey)) {
    return NextResponse.json(
      { error: "Terlalu banyak percobaan gagal. Silakan coba lagi dalam 15 menit." },
      { status: 429 },
    );
  }

  const ttlSeconds = parsed.data.rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 24;

  // Demo mode when database is not configured
  if (!process.env.DATABASE_URL) {
    const demo = DEMO_STUDENTS[0];
    const token = createParentSessionToken(
      { studentId: demo.id, nisn: parsed.data.nisn },
      ttlSeconds,
    );
    const response = NextResponse.json({
      ok: true,
      mode: "demo",
      studentName: demo.fullName,
    });
    response.cookies.set(PARENT_SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: ttlSeconds,
    });
    return response;
  }

  const db = getDb();
  const [matched] = await db
    .select({
      id: students.id,
      nisn: students.nisn,
      fullName: students.fullName,
      birthDate: students.birthDate,
      status: students.status,
    })
    .from(students)
    .where(
      and(
        eq(students.nisn, parsed.data.nisn),
        eq(students.birthDate, normalizedDate),
        eq(students.status, "ACTIVE"),
      ),
    )
    .limit(1);

  if (!matched || !matched.nisn) {
    recordFailure(rateKey);
    return NextResponse.json(
      { error: "NISN atau tanggal lahir siswa tidak cocok, atau siswa tidak aktif." },
      { status: 401 },
    );
  }

  failedAttempts.delete(rateKey);

  const token = createParentSessionToken(
    { studentId: matched.id, nisn: matched.nisn },
    ttlSeconds,
  );

  const response = NextResponse.json({
    ok: true,
    mode: "live",
    studentName: matched.fullName,
  });

  response.cookies.set(PARENT_SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ttlSeconds,
  });

  return response;
};

export const DELETE = async () => {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(PARENT_SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
};
