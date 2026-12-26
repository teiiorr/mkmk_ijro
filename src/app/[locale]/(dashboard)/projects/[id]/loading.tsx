/** Loyiha sahifasi skeleti: joylaşuvi sahifaning özi bilan bir xil, oçilganda hech narsa sakramaydi. */
export default function Loading() {
  return (
    <div aria-hidden>
      <div className="mb-6 flex min-h-12 items-center justify-between gap-3">
        <div className="skeleton-shimmer h-8 w-3/5 max-w-sm" />
        <div className="skeleton-shimmer h-12 w-28" />
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(20rem,25rem)] xl:gap-8">
        <div className="flex flex-col gap-4 xl:order-2">
          <div className="skeleton-shimmer h-80 rounded-[var(--radius-card)]" />
          <div className="skeleton-shimmer h-52 rounded-[var(--radius-card)]" />
        </div>
        <div className="flex flex-col gap-8 xl:order-1">
          <div className="skeleton-shimmer h-48 rounded-[var(--radius-card)]" />
          <div className="skeleton-shimmer h-72 rounded-[var(--radius-card)]" />
        </div>
      </div>
    </div>
  );
}
