/** AD15 while certificates load: the layout's shapes, so nothing jumps. */
export default function CertificatesLoading() {
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl" aria-busy="true">
      <div className="h-10 w-72 animate-pulse rounded-md bg-outline/60" />
      <div className="h-12 w-96 max-w-full animate-pulse rounded-md bg-outline/40" />
      <div className="h-16 w-full animate-pulse rounded-lg bg-surface" />
      <div className="flex flex-col gap-sm">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="h-16 animate-pulse rounded-lg bg-surface" />
        ))}
      </div>
    </div>
  );
}
