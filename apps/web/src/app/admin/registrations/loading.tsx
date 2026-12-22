/** Ad7 while the registrations load: the layout's shapes, so nothing jumps. */
export default function RegistrationsLoading() {
  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl" aria-busy="true">
      <div className="h-10 w-56 animate-pulse rounded-md bg-outline/60" />
      <div className="h-12 w-full max-w-2xl animate-pulse rounded-md bg-outline/40" />
      <div className="grid gap-xl lg:grid-cols-5">
        <div className="flex flex-col gap-sm lg:col-span-2">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="h-24 animate-pulse rounded-lg bg-surface" />
          ))}
        </div>
        <div className="hidden h-150 animate-pulse rounded-lg bg-surface lg:col-span-3 lg:block" />
      </div>
    </div>
  );
}
