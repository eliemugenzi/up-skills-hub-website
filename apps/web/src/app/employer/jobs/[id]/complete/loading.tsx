/** E5 while it loads: the layout's shapes, so nothing jumps. */
export default function CompleteTaskLoading() {
  return (
    <div
      className="mx-auto flex w-full max-w-form-wide flex-col gap-xl px-lg py-2xl"
      aria-busy="true"
    >
      <div className="h-10 w-56 animate-pulse rounded-md bg-outline/60" />
      <div className="h-16 animate-pulse rounded-lg bg-surface" />
      <div className="h-32 animate-pulse rounded-lg bg-surface" />
      <div className="h-96 animate-pulse rounded-lg bg-surface" />
    </div>
  );
}
