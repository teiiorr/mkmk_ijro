"use client";
import { useEffect, useRef, type ElementType } from "react";
import { cn } from "@/lib/utils";
import { fitLines, watchLine } from "@/lib/line-runner";

type Part = string | number | null | undefined | false;

/**
 * Bir qatorli matn: yorliq, izoh, jadval katagi. Hamma qator bir xil balandlikda qoladi. Matn siğmasa
 * sekin aylanib töliq körinadi, siğsa jim turadi. `still`: film nomi va boşqa asosiy nomlar, ular heç
 * qaçon aylanmaydi, siğmagan oxiri köp nuqta böladi. Uzun matn (tavsif, xabar) uçun emas.
 */
export function Line({ children, as: Tag = "span", className, id, still }: { children: Part | Part[]; as?: ElementType; className?: string; id?: string; still?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const text = (Array.isArray(children) ? children : [children]).filter((p) => p !== null && p !== undefined && p !== false).join("").replace(/\s+/g, " ");
  useEffect(() => (!still && ref.current ? watchLine(ref.current) : undefined), [still]);
  useEffect(() => {
    if (!still && ref.current) fitLines([ref.current]);
  }, [text, still]);
  if (still) return <Tag id={id} title={text} className={cn("line line-still", className)}>{text}</Tag>;
  return (
    <Tag ref={ref} id={id} className={cn("line", className)}>
      <span className="line-text" data-text={text}>{text}</span>
    </Tag>
  );
}
