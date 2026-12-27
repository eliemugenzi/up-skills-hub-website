/** AD6 while the payments load: the layout's shapes, so nothing jumps. */
export default function PaymentsLoading() {
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl" aria-busy="true">
      <div className="h-10 w-72 animate-pulse rounded-md bg-outline/60" />
      <div className="grid gap-lg sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-lg bg-surface" />
        ))}
      </div>
      <div className="h-96 animate-pulse rounded-lg bg-surface" />
    </div>
  );
}
