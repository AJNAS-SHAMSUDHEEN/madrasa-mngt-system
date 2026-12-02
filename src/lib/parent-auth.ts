import { formatWhatsAppNumber } from "./fee-logic.ts";

export function normalizeParentMobile(rawPhone: string | null | undefined): string | null {
  return formatWhatsAppNumber(rawPhone);
}

export function isValidParentPin(pin: string): boolean {
  return /^\d{6}$/.test(pin.trim());
}

export function normalizeInstitutionCode(code: string): string {
  return code
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Generates a deterministic synthetic email for Firebase Auth Email/Password login
 * so parents log in with Institution Code + Mobile Number + 6-digit PIN at ₹0 SMS cost.
 */
export function buildParentAuthEmail(
  institutionSlug: string,
  rawPhone: string
): string | null {
  const mobile = normalizeParentMobile(rawPhone);
  const slug = normalizeInstitutionCode(institutionSlug);
  if (!mobile || !slug) return null;
  return `p.${mobile}.${slug}@parent.madrasa.local`;
}
