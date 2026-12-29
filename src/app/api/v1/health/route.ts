import { NextResponse } from "next/server";

export const GET = async () => {
  return NextResponse.json({
    status: "ok",
    service: "simpes-sr8-core",
    version: "0.1.0",
    timestamp: new Date().toISOString(),
  });
};
