import { z } from "zod";

/** Mirrors the backend's ThreeCharId.format without converting codes to numbers. */
export function normalizePartyId(value: string): string {
  const code = value.trim().toUpperCase();
  return /^\d{1,3}$/.test(code) ? code.padStart(3, "0") : code;
}

export const partyIdSchema = (label: string) => z.string().trim()
  .min(1, `${label} is required`)
  .max(3, `${label} must be at most 3 characters, e.g. BTS or 001`)
  .transform(normalizePartyId);
