/** AD13 while services or partners load: the layout's shapes, so nothing jumps. */
export default function ServicesLoading() {
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl" aria-busy="true">
      <div className="h-10 w-72 animate-pulse rounded-md bg-outline/60" />
      <div className="h-12 w-full max-w-prose animate-pulse rounded-md bg-outline/40" />
      <div className="flex flex-col gap-md">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-lg bg-surface" />
        ))}
      </div>
    </div>
  );
}
