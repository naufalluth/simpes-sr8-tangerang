import { and, eq, lte } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import {
  integrationClients,
  webhookOutbox,
  webhookSubscriptions,
} from "@/db/schema";
import { signWebhookPayload } from "@/modules/integration-gateway/domain/webhook-signer";

const MAX_ATTEMPTS = 5;

export const POST = async (request: Request) => {
  const expectedSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (expectedSecret && authHeader !== `Bearer ${expectedSecret}`) {
    return NextResponse.json({ error: "UNAUTHORIZED_CRON" }, { status: 401 });
  }

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({
      mode: "demo",
      processedOutbox: 0,
      delivered: 0,
      failed: 0,
    });
  }

  const db = getDb();
  const now = new Date();

  const pendingEvents = await db
    .select()
    .from(webhookOutbox)
    .where(and(eq(webhookOutbox.status, "PENDING"), lte(webhookOutbox.nextAttemptAt, now)))
    .limit(20);

  if (pendingEvents.length === 0) {
    return NextResponse.json({ mode: "live", processedOutbox: 0, delivered: 0, failed: 0 });
  }

  // Only CLOUD satellite apps receive outgoing webhooks (LOCAL_OUTBOUND like MSGC pulls on its own)
  const activeSubs = await db
    .select({
      targetUrl: webhookSubscriptions.targetUrl,
      eventTypes: webhookSubscriptions.eventTypes,
      signingSecret: webhookSubscriptions.signingSecret,
    })
    .from(webhookSubscriptions)
    .innerJoin(integrationClients, eq(integrationClients.id, webhookSubscriptions.clientId))
    .where(
      and(
        eq(webhookSubscriptions.isActive, true),
        eq(integrationClients.isActive, true),
        eq(integrationClients.connectionMode, "CLOUD"),
      ),
    );

  let delivered = 0;
  let failed = 0;

  for (const evt of pendingEvents) {
    const matchingSubs = activeSubs.filter((s) => s.eventTypes.includes(evt.eventType));
    const rawBody = JSON.stringify({
      id: evt.id,
      eventType: evt.eventType,
      payload: evt.payload,
      createdAt: evt.createdAt.toISOString(),
    });
    const ts = Math.floor(Date.now() / 1000);

    try {
      for (const sub of matchingSubs) {
        const signature = signWebhookPayload(sub.signingSecret, ts, rawBody);
        const res = await fetch(sub.targetUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-SIMPES-Signature": signature,
          },
          body: rawBody,
          signal: AbortSignal.timeout(5000),
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} from ${sub.targetUrl}`);
        }
      }

      await db
        .update(webhookOutbox)
        .set({
          status: "DELIVERED",
          attemptCount: evt.attemptCount + 1,
          deliveredAt: new Date(),
          lastError: null,
        })
        .where(eq(webhookOutbox.id, evt.id));
      delivered++;
    } catch (err) {
      const nextAttempts = evt.attemptCount + 1;
      const exhausted = nextAttempts >= MAX_ATTEMPTS;
      const backoffMs = Math.pow(2, nextAttempts) * 60_000;

      await db
        .update(webhookOutbox)
        .set({
          status: exhausted ? "FAILED" : "PENDING",
          attemptCount: nextAttempts,
          nextAttemptAt: new Date(Date.now() + backoffMs),
          lastError: err instanceof Error ? err.message : "Dispatch failed",
        })
        .where(eq(webhookOutbox.id, evt.id));
      failed++;
    }
  }

  return NextResponse.json({
    mode: "live",
    processedOutbox: pendingEvents.length,
    delivered,
    failed,
  });
};
