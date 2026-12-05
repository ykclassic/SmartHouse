import {db} from "@/db";
import {houseEvents} from "@/db/schema";
import {AppError} from "@/lib/errors";
export async function createDoorbellEvent(sessionId:string,idempotencyKey:string){const [event]=await db.insert(houseEvents).values({sessionId,eventType:"DOORBELL_PRESSED",idempotencyKey,payload:{}}).onConflictDoNothing({target:[houseEvents.sessionId,houseEvents.idempotencyKey]}).returning();if(!event)throw new AppError("IDEMPOTENCY_CONFLICT","This doorbell event has already been submitted.",409);return event;}