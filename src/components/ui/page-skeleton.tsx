import { Card } from "@/components/ui-biib/Card";

const bar = "skeleton-shimmer rounded-[var(--radius-s)]";

/** Raqamlar kartasining örni (Stats). */
export function StatsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <Card>
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="flex flex-col gap-2.5">
            <div className={`${bar} h-7 w-16`} />
            <div className={`${bar} h-4 w-28 max-w-full`} />
          </div>
        ))}
      </div>
    </Card>
  );
}

/** Qatorli röyxatning örni (Rows). */
export function RowsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Card>
      <div className="-my-2 divide-y divide-[var(--line)]">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex min-h-[4.25rem] items-center gap-3">
            <div className="skeleton-shimmer size-11 shrink-0 rounded-[var(--radius-control)]" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className={`${bar} h-4 w-3/5`} />
              <div className={`${bar} h-3.5 w-2/5`} />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

/** Sahifa yuklanmoqda: sarlavha va qatorlar öz örnida turadi, yuklangaç hiç narsa siljimaydi. */
export function PageSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-hidden>
      <div className="mb-5 flex h-12 items-center sm:mb-6">
        <div className={`${bar} h-8 w-52`} />
      </div>
      <RowsSkeleton rows={rows} />
    </div>
  );
}
