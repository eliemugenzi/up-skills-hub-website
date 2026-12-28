/** T7 while it loads: the layout's shapes, so nothing jumps. */
export default function MyProgramLoading() {
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl" aria-busy="true">
      <div className="h-10 w-56 animate-pulse rounded-md bg-outline/60" />
      <div className="h-44 animate-pulse rounded-lg bg-surface" />
      <div className="grid gap-xl lg:grid-cols-3">
        <div className="flex flex-col gap-xl lg:col-span-2">
          <div className="h-80 animate-pulse rounded-lg bg-surface" />
          <div className="h-32 animate-pulse rounded-lg bg-surface" />
        </div>
        <div className="h-80 animate-pulse rounded-lg bg-surface" />
      </div>
    </div>
  );
}
