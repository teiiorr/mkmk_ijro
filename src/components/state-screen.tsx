import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand-logo";

/** Butun ekranli xabar (internet yöq, texnik işlar): logotip, bitta gap va bitta tugma. */
export function StateScreen({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-8 px-4 py-10 text-center">
      <BrandLogo variant="column" />
      <div>
        <h1 className="t-h2 text-balance">{title}</h1>
        <p className="mt-2 text-pretty text-[var(--ink-2)]">{text}</p>
      </div>
      {children}
    </main>
  );
}
