/** Topşiriq sahifasi yuklanayotgandagi skelet: xodim va studiya tomonida bir xil. */
export function TaskPageSkeleton() {
  return (
    <div className="mx-auto max-w-3xl" aria-hidden>
      <div className="mb-5 flex items-center gap-2 sm:mb-6">
        <div className="skeleton-shimmer size-9 shrink-0 rounded-[var(--radius-control)]" />
        <div className="skeleton-shimmer h-7 w-3/5 rounded-[var(--radius-m)]" />
      </div>
      <div className="flex flex-col gap-4 sm:gap-5">
        <div className="skeleton-shimmer h-64 w-full rounded-[var(--radius-card)]" />
        <div className="skeleton-shimmer h-40 w-full rounded-[var(--radius-card)]" />
        <div className="skeleton-shimmer h-32 w-full rounded-[var(--radius-card)]" />
      </div>
    </div>
  );
}
