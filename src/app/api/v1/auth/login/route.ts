import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { auditLogs, users } from "@/db/schema";
import { staffLoginRateLimiter } from "@/modules/identity-access/domain/login-rate-limiter";
import { verifyPassword } from "@/modules/identity-access/domain/password-hash";
import {
  createStaffSessionToken,
  STAFF_SESSION_COOKIE_NAME,
  STAFF_SESSION_TTL_SECONDS,
} from "@/modules/identity-access/domain/staff-session-token";

const StaffLoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const POST = async (request: Request) => {
  const body: unknown = await request.json().catch(() => null);
  const parsed = StaffLoginSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Email atau kata sandi tidak valid, atau akun belum aktif." },
      { status: 400 },
    );
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const rateKey = `${ip}:${normalizedEmail}`;

  const decision = staffLoginRateLimiter.check(rateKey);
  if (!decision.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${Math.ceil(decision.retryAfterSeconds / 60)} menit.`,
      },
      { status: 429 },
    );
  }

  const db = getDb();
  const [userRow] = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (!userRow) {
    const [anyUser] = await db.select({ id: users.id }).from(users).limit(1);
    if (!anyUser) {
      return NextResponse.json(
        {
          error:
            "Database belum berisi akun. Jalankan 'npm run db:push && npm run db:seed' lalu restart server.",
        },
        { status: 503 },
      );
    }
    staffLoginRateLimiter.recordFailure(rateKey);
    return NextResponse.json(
      { error: "Email atau kata sandi tidak valid, atau akun belum aktif." },
      { status: 401 },
    );
  }

  if (
    !userRow.isActive ||
    !verifyPassword(parsed.data.password, userRow.passwordHash)
  ) {
    staffLoginRateLimiter.recordFailure(rateKey);
    return NextResponse.json(
      { error: "Email atau kata sandi tidak valid, atau akun belum aktif." },
      { status: 401 },
    );
  }

  staffLoginRateLimiter.clear(rateKey);

  const token = createStaffSessionToken({
    userId: userRow.id,
    email: userRow.email,
  });

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: userRow.id,
    action: "STAFF_LOGIN_SUCCESS",
    entityType: "users",
    entityId: userRow.id,
    metadata: { email: userRow.email },
  });

  const response = NextResponse.json({
    ok: true,
    user: {
      id: userRow.id,
      email: userRow.email,
      fullName: userRow.fullName,
      mustChangePassword: userRow.mustChangePassword,
    },
  });

  response.cookies.set(STAFF_SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: STAFF_SESSION_TTL_SECONDS,
  });

  return response;
};
