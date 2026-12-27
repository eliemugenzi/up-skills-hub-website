/** AD8 while the figures load: the cards' shapes, so nothing jumps. */
export default function ReportsLoading() {
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl" aria-busy="true">
      <div className="h-10 w-56 animate-pulse rounded-md bg-outline/60" />
      <div className="h-12 w-96 max-w-full animate-pulse rounded-md bg-surface" />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-xl xl:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-80 animate-pulse rounded-lg bg-surface" />
        ))}
      </div>
    </div>
  );
}
