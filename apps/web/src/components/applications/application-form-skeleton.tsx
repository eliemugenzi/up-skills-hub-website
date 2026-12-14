import { ApplicationShell } from './application-shell';

/** Loading state of the application pages: the card with placeholder fields. */
export function ApplicationFormSkeleton({ width }: { width: 'form' | 'form-wide' }) {
  return (
    <ApplicationShell width={width}>
      <div
        aria-busy="true"
        className="flex animate-pulse flex-col gap-xl motion-reduce:animate-none"
      >
        <div className="h-9 w-2/3 rounded-md bg-surface-alt" />
        <div className="h-5 w-full rounded-md bg-surface-alt" />
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex flex-col gap-xs">
            <div className="h-5 w-1/3 rounded-md bg-surface-alt" />
            <div className="h-12 w-full rounded-md bg-surface-alt" />
          </div>
        ))}
        <div className="h-12 w-full rounded-md bg-surface-alt" />
      </div>
    </ApplicationShell>
  );
}
