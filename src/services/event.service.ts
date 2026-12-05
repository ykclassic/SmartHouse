import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { houseEvents } from "@/db/schema";
import { doorbellSchema } from "@/lib/validation/house-state";

export async function createDoorbellEvent(sessionId: string, idempotencyKey: string) {
  const { idempotencyKey: key } = doorbellSchema.parse({ idempotencyKey });

  const [inserted] = await db
    .insert(houseEvents)
    .values({
      sessionId,
      eventType: "DOORBELL_PRESSED",
      idempotencyKey: key,
      payload: {},
    })
    .onConflictDoNothing({
      target: [houseEvents.sessionId, houseEvents.idempotencyKey],
    })
    .returning();

  if (inserted) return { event: inserted, duplicate: false };

  const [existing] = await db
    .select()
    .from(houseEvents)
    .where(
      and(
        eq(houseEvents.sessionId, sessionId),
        eq(houseEvents.idempotencyKey, key),
      ),
    )
    .limit(1);

  // The unique constraint is the concurrency boundary. If a conflicting row
  // cannot be read, surface the database inconsistency instead of pretending
  // the request was accepted.
  if (!existing) throw new Error("IDEMPOTENT_EVENT_LOOKUP_FAILED");

  return { event: existing, duplicate: true };
}
