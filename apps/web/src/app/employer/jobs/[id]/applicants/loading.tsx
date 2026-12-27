export default function Loading() {
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl" aria-busy="true">
      <div className="h-4 w-64 animate-pulse rounded-sm bg-outline/60" />
      <div className="h-10 w-2/3 animate-pulse rounded-md bg-surface" />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-lg lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="flex flex-col gap-md">
          {[0, 1, 2].map((n) => (
            <div key={n} className="h-32 animate-pulse rounded-lg bg-surface" />
          ))}
        </div>
        <div className="hidden h-96 animate-pulse rounded-lg bg-surface lg:block" />
      </div>
    </div>
  );
}
