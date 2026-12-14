import { Section } from '@/components/ui/section';

/** Placeholder while the internship content loads. */
export default function InternshipLoading() {
  return (
    <Section aria-busy="true">
      <div className="grid grid-cols-1 items-center gap-3xl motion-safe:animate-pulse lg:grid-cols-12">
        <div className="flex flex-col gap-lg lg:col-span-6">
          <div className="h-4 w-40 rounded-sm bg-surface-alt" />
          <div className="h-12 w-3/4 rounded-md bg-surface-alt" />
          <div className="h-6 w-full rounded-sm bg-surface-alt" />
          <div className="h-12 w-52 rounded-md bg-surface-alt" />
        </div>
        <div className="aspect-4/3 rounded-xl bg-surface-alt lg:col-span-6" />
      </div>
    </Section>
  );
}
