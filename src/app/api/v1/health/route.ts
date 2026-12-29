import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";

export const GET = async (request: Request) => {
  const { searchParams } = new URL(request.url);
  const shouldPingDb = searchParams.get("db") === "ping";

  let dbStatus: "skipped" | "ok" | "unconfigured" | "error" = "skipped";

  if (shouldPingDb) {
    if (!process.env.DATABASE_URL) {
      dbStatus = "unconfigured";
    } else {
      try {
        const db = getDb();
        await db.execute(sql`SELECT 1`);
        dbStatus = "ok";
      } catch {
        dbStatus = "error";
        return NextResponse.json(
          {
            status: "degraded",
            service: "simpes-sr8-core",
            db: dbStatus,
            timestamp: new Date().toISOString(),
          },
          { status: 503 },
        );
      }
    }
  }

  return NextResponse.json({
    status: "ok",
    service: "simpes-sr8-core",
    version: "0.1.0",
    db: dbStatus,
    timestamp: new Date().toISOString(),
  });
};
