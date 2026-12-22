/** AD1 while the overview loads: the layout's shapes, so nothing jumps. */
export default function AdminOverviewLoading() {
  return (
    <div className="flex flex-col gap-2xl px-lg py-2xl lg:px-2xl" aria-busy="true">
      <div className="h-12 w-80 max-w-full animate-pulse rounded-md bg-outline/60" />
      {[4, 4].map((count, row) => (
        <div key={row} className="grid gap-lg sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: count }, (_, index) => (
            <div key={index} className="h-36 animate-pulse rounded-lg bg-surface" />
          ))}
        </div>
      ))}
      <div className="grid gap-lg xl:grid-cols-5">
        <div className="h-72 animate-pulse rounded-lg bg-surface xl:col-span-3" />
        <div className="h-72 animate-pulse rounded-lg bg-surface xl:col-span-2" />
      </div>
    </div>
  );
}
