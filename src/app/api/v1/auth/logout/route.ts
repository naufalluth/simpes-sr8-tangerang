import { NextResponse } from "next/server";
import { PARENT_SESSION_COOKIE_NAME } from "@/modules/identity-access/domain/parent-session-token";
import { STAFF_SESSION_COOKIE_NAME } from "@/modules/identity-access/domain/staff-session-token";

export const POST = async () => {
  const response = NextResponse.json({ ok: true });
  const cookieOpts = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  };
  response.cookies.set(STAFF_SESSION_COOKIE_NAME, "", cookieOpts);
  response.cookies.set(PARENT_SESSION_COOKIE_NAME, "", cookieOpts);
  return response;
};
