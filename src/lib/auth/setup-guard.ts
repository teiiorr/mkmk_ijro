/**
 * Birinchi direktor manzili (FIRST_DIRECTOR_EMAIL). Belgilangan boʻlsa, /setup faqat shu manzil bilan
 * oʻtadi: server ochiq turganda begona odam birinchi boʻlib direktor boʻlib olmaydi. Boʻsh boʻlsa cheklov yoʻq.
 */
export function firstDirectorEmail(): string | null {
  const v = process.env.FIRST_DIRECTOR_EMAIL?.trim().toLowerCase();
  return v ? v : null;
}

export function isAllowedSetupEmail(email: string): boolean {
  const only = firstDirectorEmail();
  return !only || email.trim().toLowerCase() === only;
}
