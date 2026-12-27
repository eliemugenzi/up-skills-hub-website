import { districtName, Role } from '@up-skills-hub/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { cache } from 'react';
import { type HireAction, PublicProfileView } from '@/components/talent/public-profile';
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
 * M2 public trainee profile (FR-PRF-01–03). "Hire Now" signs visitors in as
 * an employer and brings them back; signed-in employers invite the trainee
 * to one of their open tasks. Trainees and admins don't see it.
 */
export default async function TalentProfilePage({ params }: Props) {
  const { slug } = await params;
  const [profile, user] = await Promise.all([loadProfile(slug), getSession()]);
  if (!profile) notFound();
  const hire: HireAction | null = !user
    ? {
        kind: 'login',
        href: `/login?${new URLSearchParams({ as: 'employer', next: `/talent/${profile.slug}` }).toString()}`,
      }
    : user.role === Role.EMPLOYER
      ? { kind: 'invite', slug: profile.slug }
      : null;
  return <PublicProfileView profile={profile} hire={hire} />;
}
