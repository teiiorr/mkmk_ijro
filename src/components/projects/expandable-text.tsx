"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { IconChevronDown } from "@tabler/icons-react";
import { Button } from "@/components/ui-biib/Button";
import { cn } from "@/lib/utils";

/** Uzun matn telefonda olti qatorda, tugma bosilsa töliq oçiladi. Kompyuterda doim töliq. */
export function ExpandableText({ text }: { text: string }) {
  const t = useTranslations("projects.text");
  const [open, setOpen] = useState(false);
  const id = useId();
  const long = text.length > 260;
  return (
    <div className="flex flex-col items-end gap-1">
      <p id={id} className={cn("w-full whitespace-pre-line break-words text-pretty leading-relaxed text-[var(--ink)]", long && !open && "line-clamp-6 lg:line-clamp-none")}>
        {text}
      </p>
      {long && (
        <Button variant="ghost" size="40" className="lg:hidden" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          {t(open ? "less" : "more")}
          <IconChevronDown aria-hidden className={cn("size-5 transition-transform", open && "rotate-180")} />
        </Button>
      )}
    </div>
  );
}
