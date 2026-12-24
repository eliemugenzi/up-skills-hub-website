/** AD9 while the site content loads: the layout's shapes, so nothing jumps. */
export default function SiteContentLoading() {
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl" aria-busy="true">
      <div className="h-10 w-72 animate-pulse rounded-md bg-outline/60" />
      <div className="h-6 w-full max-w-prose animate-pulse rounded-md bg-outline/40" />
      <div className="grid items-start gap-xl lg:grid-cols-[16rem_minmax(0,1fr)]">
        <div className="h-96 animate-pulse rounded-lg bg-surface" />
        <div className="h-96 animate-pulse rounded-lg bg-surface" />
      </div>
    </div>
  );
}
