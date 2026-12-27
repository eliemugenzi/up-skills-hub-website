/** Messages while it loads: the three columns' shapes, so nothing jumps. */
export default function MessagesLoading() {
  return (
    <div className="flex flex-col gap-xl px-lg py-xl lg:px-2xl" aria-busy="true">
      <div className="h-10 w-48 animate-pulse rounded-md bg-outline/60" />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-lg lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="h-96 animate-pulse rounded-lg bg-surface" />
        <div className="hidden h-96 animate-pulse rounded-lg bg-surface lg:block" />
      </div>
    </div>
  );
}
