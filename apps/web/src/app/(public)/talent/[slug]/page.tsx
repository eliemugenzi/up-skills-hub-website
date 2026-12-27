import { districtName } from '@up-skills-hub/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { cache } from 'react';
import { PublicProfileView } from '@/components/talent/public-profile';
import { getSession } from '@/lib/auth/session';
import { getPublicProfile } from '@/lib/data/talent';

const loadProfile = cache(getPublicProfile);

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const profile = await loadProfile((await params).slug);
  if (!profile) return {};
  const t = await getTranslations('Talent.profile');
  const headline = profile.headline ?? '';
  return {
    title: headline
      ? t('metaTitle', { name: profile.fullName, headline })
      : t('metaTitleNoHeadline', { name: profile.fullName }),
    description: t('metaDescription', {
      name: profile.fullName,
      headline: headline || (districtName(profile.district) ?? ''),
    }),
  };
}

/**
 * M2 public trainee profile (FR-PRF-01–03). Visitors get "Hire Now", which
 * signs them in as an employer and brings them back; it's hidden for
 * signed-in users until invitations to tasks exist (PR 4).
 */
export default async function TalentProfilePage({ params }: Props) {
  const { slug } = await params;
  const [profile, user] = await Promise.all([loadProfile(slug), getSession()]);
  if (!profile) notFound();
  const hireHref = user
    ? null
    : `/login?${new URLSearchParams({ as: 'employer', next: `/talent/${profile.slug}` }).toString()}`;
  return <PublicProfileView profile={profile} hireHref={hireHref} />;
}
