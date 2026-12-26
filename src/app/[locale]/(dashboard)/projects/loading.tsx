/** Loyihalar röyxati skeleti: sarlavha, qidiruv va kartoçkalar öz joyida turadi. */
export default function Loading() {
  return (
    <div aria-hidden>
      <div className="mb-6 flex min-h-12 items-center justify-between gap-3">
        <div className="skeleton-shimmer h-8 w-40" />
        <div className="skeleton-shimmer h-12 w-32" />
      </div>
      <div className="flex flex-col gap-3">
        <div className="skeleton-shimmer h-12" />
        <div className="skeleton-shimmer h-12" />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:gap-4 xl:grid-cols-3">
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className="skeleton-shimmer h-48 rounded-[var(--radius-card)]" />
        ))}
      </div>
    </div>
  );
}
