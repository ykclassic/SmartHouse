import {and,eq} from "drizzle-orm";
import {db} from "@/db";
import {houseMembers} from "@/db/schema";
import {AppError} from "@/lib/errors";
import type {AuthenticatedPrincipal} from "@/lib/auth/principal";
export async function requireSessionRole(sessionId:string,principal:AuthenticatedPrincipal,allowedRoles:Array<"owner"|"controller"|"display">){const [member]=await db.select().from(houseMembers).where(and(eq(houseMembers.sessionId,sessionId),eq(houseMembers.principalId,principal.subject),eq(houseMembers.status,"active"))).limit(1);if(!member||!allowedRoles.includes(member.role))throw new AppError("FORBIDDEN","You do not have permission to access this house session.",403);return member;}