export type PhoneLink = { label: string; href: string };

/**
 * Erkin yozilgan telefon matnidan bosiladigan havolalar: "99 123-45-67, 91 1234567".
 * Özbekiston raqamlari bir xil körinişga keltiriladi, tuşunarsiz bölak tashlab yuboriladi.
 */
export function phoneLinks(text: string | null | undefined): PhoneLink[] {
  const out: PhoneLink[] = [];
  for (const part of (text ?? "").split(/[,;\n]+/)) {
    const raw = part.trim();
    const digits = raw.replace(/\D/g, "");
    const local = digits.length === 9 ? digits : digits.length === 12 && digits.startsWith("998") ? digits.slice(3) : null;
    if (local) {
      out.push({ label: `+998 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5, 7)} ${local.slice(7)}`, href: `tel:+998${local}` });
    } else if (digits.length >= 5) {
      out.push({ label: raw, href: `tel:${raw.startsWith("+") ? "+" : ""}${digits}` });
    }
  }
  return out;
}
