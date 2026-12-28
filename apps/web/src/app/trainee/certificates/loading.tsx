/** T8 while certificates load: the layout's shapes, so nothing jumps. */
export default function MyCertificatesLoading() {
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl" aria-busy="true">
      <div className="h-10 w-64 animate-pulse rounded-md bg-outline/60" />
      <div className="grid gap-xl lg:grid-cols-2">
        {[0, 1].map((index) => (
          <div key={index} className="h-96 animate-pulse rounded-lg bg-surface" />
        ))}
      </div>
    </div>
  );
}
