import { z } from "zod";

export const ownerEmailSchema = z.string().trim().email().max(320);
export const verificationCodeSchema = z.string().trim().regex(/^\d{4,12}$/, "Enter the verification code from your email.");
export const ownerPasswordSchema = z.string().min(12).max(128);

export function validateOwnerEmail(value: string): string | null {
  const result = ownerEmailSchema.safeParse(value);
  return result.success ? result.data : null;
}

export function validateVerificationCode(value: string): string | null {
  const result = verificationCodeSchema.safeParse(value);
  return result.success ? result.data : null;
}

export function validateOwnerPassword(value: string): string | null {
  const result = ownerPasswordSchema.safeParse(value);
  return result.success ? result.data : null;
}
