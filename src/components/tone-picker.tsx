"use client";
import { useTranslations } from "next-intl";
import { TONES } from "@/lib/appearance";
import { useTheme } from "@/lib/use-theme";

/** Orqa fon rangi: bitta bosiş, darhol almaşadi, şu qurilmada eslab qolinadi. */
export function TonePicker({ labelledBy }: { labelledBy: string }) {
  const t = useTranslations("theme.tone");
  const { tone, setTone } = useTheme();
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="grid w-full grid-cols-6">
      {TONES.map((v) => (
        <button key={v} type="button" role="radio" aria-checked={tone === v} aria-label={t(v)} title={t(v)} onClick={() => setTone(v)} className="tone-option">
          <span aria-hidden className="tone-dot" data-value={v} />
        </button>
      ))}
    </div>
  );
}
