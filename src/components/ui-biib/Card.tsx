import * as React from "react";
import { cn } from "@/lib/utils";

type CardProps = React.HTMLAttributes<HTMLDivElement> & {
  /** Standart paddingni olib tashlaydi (masalan, karta roʻyxatni toʻliq oʻrab olganda). */
  bare?: boolean;
  /**
   * Oyna oʻrniga qattiq `--surface`. «Grani»: matn zich boʻlsa (jadval, uzun forma),
   * yoki karta boshqa oyna ichida boʻlsa (oyna-ustida-oyna boʻlmasin) — shu bilan.
   */
  solid?: boolean;
  /** Hover'da yengil koʻtarilish; faqat oʻzi havola boʻlgan kartalar uchun. */
  interactive?: boolean;
};

/**
 * Kontent kartasi (`.card-glass`): tiniq yuza, orqasidagi fon sal bilinib turadi, blur yöq. Radius 20.
 * Bir darajali idish: karta ichida boshqa ramka yoki karta boʻlmaydi, qatorlar boʻshliq va
 * `--surface-2` qadam bilan ajraladi.
 */
export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, bare, solid, interactive, ...p }, ref) => (
    <div
      ref={ref}
      className={cn(
        "rounded-[var(--radius-card)] text-[var(--ink)]",
        solid
          ? "border border-[var(--line)] bg-[var(--surface)]"
          : "card-glass",
        !bare && "p-5 sm:p-6",
        interactive && "pressable card-link",
        className,
      )}
      {...p}
    />
  ),
);
Card.displayName = "Card";
