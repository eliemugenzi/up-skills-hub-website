import { type SiteContent } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/ui/button';
import { ContentIcon } from '@/components/ui/content-icon';
import { IconCircle } from '@/components/ui/icon-circle';
import { Media } from '@/components/ui/media';
import { Section } from '@/components/ui/section';

/** Splits the headline so the highlighted phrase can be shown in teal. */
function splitHeadline(headline: string, highlight: string): [string, string, string] {
  const index = highlight ? headline.indexOf(highlight) : -1;
  if (index < 0) return [headline, '', ''];
  return [headline.slice(0, index), highlight, headline.slice(index + highlight.length)];
}

/**
 * FR-HOME-01 hero (DESIGN.md §8): split layout with the teal overline, the
 * editable headline with one phrase in teal, sub-text, "Explore Programs" and
 * "Hire Our Talent", a photo with a teal dot, and a row of three trust stats
 * (achievements, FR-ABT-01).
 */
export async function Hero({
  hero,
  achievements,
}: {
  hero: SiteContent['hero'];
  achievements: SiteContent['achievements'];
}) {
  const t = await getTranslations('Home.hero');
  const [before, highlighted, after] = splitHeadline(hero.headline, hero.highlight);
  const featured = achievements[0];
  const stats = achievements.slice(0, 3);

  return (
    <Section>
      <div className="grid grid-cols-1 items-center gap-3xl lg:grid-cols-12">
        <div className="flex flex-col gap-xl lg:col-span-6">
          <p className="text-overline text-accent uppercase">{hero.overline}</p>
          <h1 className="text-display-mobile text-balance text-on-surface lg:text-display">
            {before}
            {highlighted ? <span className="text-accent">{highlighted}</span> : null}
            {after}
          </h1>
          <p className="max-w-prose text-body-lg text-pretty text-on-surface-variant">
            {hero.subtext}
          </p>
          <div className="flex flex-wrap items-center gap-lg pt-xs">
            <ButtonLink href="/courses">{t('explorePrograms')}</ButtonLink>
            <ButtonLink href="/talent" variant="hire">
              {t('hireTalent')}
            </ButtonLink>
          </div>
        </div>

        <div className="relative lg:col-span-6">
          <span
            aria-hidden
            className="absolute -top-md -right-md z-10 size-12 rounded-full bg-accent"
          />
          <Media src={hero.imageUrl} alt={hero.imageAlt} priority />
          {featured ? (
            <div className="absolute -bottom-lg left-lg z-10 flex items-center gap-md rounded-lg border border-outline bg-surface p-lg shadow-card-hover sm:left-xl">
              <IconCircle size="sm">
                <ContentIcon name="trending-up" />
              </IconCircle>
              <p className="flex flex-col">
                <span className="text-label text-on-surface tabular-nums">
                  {featured.value} {featured.label.toLowerCase()}
                </span>
                <span className="text-caption text-on-surface-variant">{t('featuredCaption')}</span>
              </p>
            </div>
          ) : null}
        </div>
      </div>

      {stats.length ? (
        <dl className="mt-4xl grid grid-cols-1 gap-xl border-t border-outline pt-4xl sm:grid-cols-3">
          {stats.map((stat) => (
            <div key={stat.label} className="flex items-center gap-lg">
              <IconCircle>
                <ContentIcon name={stat.icon} />
              </IconCircle>
              <div className="flex flex-col-reverse">
                <dt className="text-body-sm text-on-surface-variant">{stat.label}</dt>
                <dd className="text-h2-mobile text-on-surface tabular-nums lg:text-h2">
                  {stat.value}
                </dd>
              </div>
            </div>
          ))}
        </dl>
      ) : null}
    </Section>
  );
}
