"use client";
import { createAuthClient } from "@neon/auth/next";

/** Browser client uses the same-origin /api/auth proxy. */
export const authClient = createAuthClient();
