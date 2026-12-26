import { cn } from "@/lib/utils";
import { Card } from "./Card";
import { Line } from "./Line";

export type Stat = { label: string; value: string | null; tone?: "success" | "warning" | "danger"; note?: string; noteTone?: "success" | "danger" };

const COLUMNS: Record<number, string> = { 1: "sm:grid-cols-1", 2: "sm:grid-cols-2", 4: "sm:grid-cols-4", 5: "sm:grid-cols-3 lg:grid-cols-5", 6: "sm:grid-cols-3 2xl:grid-cols-6" };
const TONE = { success: "text-[var(--success)]", warning: "text-[var(--warning)]", danger: "text-[var(--danger)]" };

/** Raqamlar kartasi: katta son, ostida nomi. Telefonda ikki ustun, eni matnga qarab. Qiymati yöq (null) körsatkiç çiqmaydi. */
export function Stats({ items }: { items: Stat[] }) {
  const shown = items.filter((s) => s.value !== null);
  if (shown.length === 0) return null;
  // Uzun qiymat (pul) telefonda ikki ustunga siğmaydi: şunda kartadagi hamma son biroz kiçik.
  const long = shown.some((s) => s.value!.length > 10);
  return (
    <Card>
      <ul className={cn("grid grid-cols-[repeat(2,minmax(0,auto))] gap-x-4 gap-y-5 max-sm:[&>li:last-child:nth-child(odd)]:col-span-2", COLUMNS[shown.length] ?? "sm:grid-cols-3")}>
        {shown.map((s) => (
          <li key={s.label} className="min-w-0">
            <Line className={cn("t-h1 tabular-nums", long && "max-sm:text-lg", s.tone ? TONE[s.tone] : "text-[var(--ink)]")}>{s.value}</Line>
            <Line className="t-small text-[var(--ink-3)]">{s.label}</Line>
            {s.note && <Line className={cn("t-small tabular-nums", s.noteTone ? TONE[s.noteTone] : "text-[var(--ink-3)]")}>{s.note}</Line>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
