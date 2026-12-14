import { type ReactNode } from 'react';
import { Section, SectionHeader } from '@/components/ui/section';

/**
 * Dark call-to-action band (DESIGN.md §7, FR-HOME-08): a title, optional
 * text and one or two large buttons. Buttons inside should use the
 * focus-ring-on-dark class.
 */
export function CtaBand({
  title,
  intro,
  children,
}: {
  title: ReactNode;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Section tone="inverse" containerClassName="flex flex-col items-center gap-xl text-center">
      <SectionHeader title={title} intro={intro} align="center" tone="inverse" />
      <div className="flex flex-wrap items-center justify-center gap-lg">{children}</div>
    </Section>
  );
}
