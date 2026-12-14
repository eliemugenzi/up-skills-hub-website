import { type SiteContent } from '@up-skills-hub/shared';
import { Briefcase, GraduationCap } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';
import { IconCircle } from '@/components/ui/icon-circle';
import { Section, SectionHeader } from '@/components/ui/section';
import { StepSequence } from '@/components/ui/step-sequence';
import { parseTracks } from './parse-tracks';

/**
 * FR-INT-01 "About the internship": who can apply, duration, the academic and
 * professional tracks, and how selection works. All text is Admin-editable.
 */
export async function InternshipAbout({ internship }: { internship: SiteContent['internship'] }) {
  const t = await getTranslations('Internship.about');
  const tracks = parseTracks(internship.tracks);

  return (
    <Section tone="alt" aria-labelledby="about-title" containerClassName="flex flex-col gap-4xl">
      <div className="grid grid-cols-1 gap-3xl lg:grid-cols-2">
        <div className="flex flex-col gap-xl">
          <SectionHeader id="about-title" overline={t('overline')} title={t('title')} />
          <dl className="flex flex-col gap-lg">
            <div className="flex flex-col gap-xs">
              <dt className="text-label text-on-surface">{t('whoCanApply')}</dt>
              <dd className="text-body-md text-pretty text-on-surface-variant">
                {internship.whoCanApply}
              </dd>
            </div>
            <div className="flex flex-col gap-xs">
              <dt className="text-label text-on-surface">{t('duration')}</dt>
              <dd className="text-body-md text-pretty text-on-surface-variant">
                {internship.duration}
              </dd>
            </div>
          </dl>
        </div>

        {tracks ? (
          <ul className="grid grid-cols-1 content-start gap-xl sm:grid-cols-2">
            {tracks.map((track, index) => {
              const Icon = index % 2 === 0 ? GraduationCap : Briefcase;
              return (
                <Card as="li" key={track.title} className="flex flex-col gap-sm">
                  <IconCircle size="sm">
                    <Icon strokeWidth={1.75} aria-hidden />
                  </IconCircle>
                  <h3 className="text-h4 text-on-surface">{track.title}</h3>
                  <p className="text-body-sm text-pretty text-on-surface-variant">{track.text}</p>
                </Card>
              );
            })}
          </ul>
        ) : (
          <Card className="flex flex-col gap-sm self-start">
            <IconCircle size="sm">
              <GraduationCap strokeWidth={1.75} aria-hidden />
            </IconCircle>
            <h3 className="text-h4 text-on-surface">{t('tracks')}</h3>
            <p className="text-body-sm text-pretty text-on-surface-variant">{internship.tracks}</p>
          </Card>
        )}
      </div>

      {internship.selectionSteps.length ? (
        <div className="flex flex-col gap-2xl border-t border-outline pt-2xl">
          <h3 className="text-h3 text-on-surface">{t('selectionTitle')}</h3>
          <StepSequence steps={internship.selectionSteps} headingLevel={4} />
        </div>
      ) : null}
    </Section>
  );
}
