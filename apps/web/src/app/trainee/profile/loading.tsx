/** T6/T2 while the profile loads: the layout's shapes, so nothing jumps. */
export default function ProfileLoading() {
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl" aria-busy="true">
      <div className="h-10 w-72 animate-pulse rounded-md bg-outline/60" />
      <div className="h-6 w-full max-w-prose animate-pulse rounded-md bg-outline/40" />
      <div className="h-40 animate-pulse rounded-lg bg-surface" />
      <div className="grid gap-xl lg:grid-cols-3">
        <div className="flex flex-col gap-xl lg:col-span-2">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="h-56 animate-pulse rounded-lg bg-surface" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-lg bg-surface" />
      </div>
    </div>
  );
}
