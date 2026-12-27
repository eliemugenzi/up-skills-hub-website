/** E6 while it loads: the layout's shapes, so nothing jumps. */
export default function EmployerPaymentsLoading() {
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl" aria-busy="true">
      <div className="h-10 w-56 animate-pulse rounded-md bg-outline/60" />
      <div className="h-10 w-80 animate-pulse rounded-md bg-surface" />
      <div className="h-72 animate-pulse rounded-lg bg-surface" />
    </div>
  );
}
