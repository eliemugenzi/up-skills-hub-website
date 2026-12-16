import { formatRwf, type InternshipLevel, type SiteContent } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/ui/button';
import { Media } from '@/components/ui/media';
import { Section, SectionHeader } from '@/components/ui/section';

/**
 * FR-HOME-04: Academic Internship & Mentorship beside a photo: fees by level,
 * the steps of the internship (DESIGN.md §8), the Learn → … → Grow approach
 * and "Apply for Internship".
 */
export async function InternshipTeaser({
  internship,
  levels,
}: {
  internship: SiteContent['internship'];
  /** Fees by level, from the program catalogue. */
  levels: InternshipLevel[];
}) {
  const t = await getTranslations('Home.internship');
  return (
    <Section id="internship" aria-labelledby="internship-title" className="border-t border-outline">
      <div className="grid grid-cols-1 items-center gap-3xl lg:grid-cols-12">
        <Media src={internship.imageUrl} alt={internship.imageAlt} className="lg:col-span-6" />
        <div className="flex min-w-0 flex-col gap-lg lg:col-span-6">
          <SectionHeader
            id="internship-title"
            overline={t('overline')}
            title={t('title')}
            intro={t('intro')}
          />

          {levels.length ? (
            <div className="overflow-x-auto rounded-lg border border-outline bg-surface">
              <table className="w-full border-collapse text-left">
                <caption className="sr-only">{t('feesCaption')}</caption>
                <thead>
                  <tr className="border-b border-outline bg-surface-alt">
                    <th scope="col" className="px-md py-sm text-label text-on-surface">
                      {t('level')}
                    </th>
                    <th scope="col" className="px-md py-sm text-label text-on-surface">
                      {t('mentorshipFee')}
                    </th>
                    <th scope="col" className="px-md py-sm text-right text-label text-on-surface">
                      {t('programFee')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline">
                  {levels.map((level) => (
                    <tr key={level.level}>
                      <th
                        scope="row"
                        className="px-md py-sm text-body-sm font-normal text-on-surface"
                      >
                        {level.level}
                      </th>
                      <td className="px-md py-sm text-label whitespace-nowrap text-on-surface tabular-nums">
                        {formatRwf(level.mentorshipFee)}
                      </td>
                      <td className="px-md py-sm text-right text-label whitespace-nowrap text-secondary tabular-nums">
                        {formatRwf(level.programFee)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {internship.steps.length ? (
            <div className="flex flex-col gap-sm">
              <h3 className="text-label text-on-surface">{t('stepsTitle')}</h3>
              <ol className="flex flex-wrap gap-sm">
                {internship.steps.map((step, index) => (
                  <li
                    key={step.title}
                    className="inline-flex items-center gap-xs rounded-full bg-primary-container py-xs pr-md pl-xs text-caption text-on-primary-container"
                  >
                    <span
                      aria-hidden
                      className="inline-flex size-6 items-center justify-center rounded-full bg-primary text-caption text-on-primary tabular-nums"
                    >
                      {index + 1}
                    </span>
                    {step.title}
                  </li>
                ))}
              </ol>
            </div>
          ) : null}

          {internship.journey.length ? (
            <p className="rounded-md border border-outline bg-surface-alt px-md py-sm text-label text-accent">
              {internship.journey.join(' → ')}
            </p>
          ) : null}

          <ButtonLink href="/register?track=internship" className="self-start">
            {t('apply')}
          </ButtonLink>
        </div>
      </div>
    </Section>
  );
}
