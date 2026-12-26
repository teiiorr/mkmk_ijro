/** Bosh sahifa skeleti: haqiqiy bloklar bilan bir xil joylashuv, sahifa almashganda sakramaydi. */
export default function Loading() {
  return (
    <div className="flex flex-col gap-8 lg:gap-12" aria-hidden>
      <div className="flex items-center gap-3">
        <div className="skeleton-shimmer size-11 rounded-full" />
        <div className="space-y-1.5">
          <div className="skeleton-shimmer h-5 w-44 rounded" />
          <div className="skeleton-shimmer h-4 w-28 rounded" />
        </div>
      </div>
      <div>
        <div className="mb-4 skeleton-shimmer h-6 w-52 rounded" />
        <div className="rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
          <div className="skeleton-shimmer mb-4 h-[var(--input-h)] w-full rounded-[var(--radius-control)]" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="space-y-2 border-t border-[var(--line)] py-3 first-of-type:border-t-0">
              <div className="skeleton-shimmer h-4 w-2/3 rounded" />
              <div className="skeleton-shimmer h-4 w-full rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
