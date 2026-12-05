import {db} from "@/db";
import {houseMembers,houseSessions} from "@/db/schema";
import type {AuthenticatedPrincipal} from "@/lib/auth/principal";
export async function createHouseSession(principal:AuthenticatedPrincipal){return db.transaction(async tx=>{const [session]=await tx.insert(houseSessions).values({ownerId:principal.subject}).returning();await tx.insert(houseMembers).values({sessionId:session.sessionId,principalId:principal.subject,role:"owner"});return session;});}