/**
 * "Jarayon" matni: har bir qatori bitta qadam (buyruq, bayon, hozirgi holat), eng yangisi pastda.
 * Matn qoʻlda yoziladi, shuning uchun faqat boʻsh qatorlar tashlanadi, boshqa hech narsa oʻzgarmaydi.
 */
export function processLines(text: string | null | undefined): string[] {
  return (text ?? "")
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** Roʻyxatlar uchun qisqa koʻrinish: oxirgi qadam. */
export function latestProcessLine(text: string | null | undefined): string | null {
  return processLines(text).at(-1) ?? null;
}
