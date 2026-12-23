/** AD11 while a settings tab loads: the layout's shapes, so nothing jumps. */
export default function SettingsLoading() {
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl" aria-busy="true">
      <div className="h-10 w-72 animate-pulse rounded-md bg-outline/60" />
      <div className="h-12 w-full animate-pulse rounded-md bg-surface" />
      <div className="flex flex-col gap-lg">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="h-56 animate-pulse rounded-lg bg-surface" />
        ))}
      </div>
    </div>
  );
}
