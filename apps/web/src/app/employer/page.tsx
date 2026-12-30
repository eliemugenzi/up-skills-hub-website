import { formatDate, Role, formatPhone } from '@up-skills-hub/shared';
import { CheckCircle2, Headphones } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';
import { DashboardGreeting } from '@/components/dashboard/greeting';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { requireRole } from '@/lib/auth/session';
import { getSiteContent } from '@/lib/data/content';
import { getEmployerHome } from '@/lib/data/dashboard-homes';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('DashboardHome');
  return { title: t('metaEmployer'), robots: { index: false, follow: false } };
}

type Step = { title: string; text: string };

/**
 * AD5 Employer home: the approved company's details, how hiring will work
 * once the Talent Marketplace opens, and how to reach the office. Only
 * approved employers can sign in, so there is no pending state here.
 */
export default async function EmployerHomePage() {
  const user = await requireRole(Role.EMPLOYER);
  const [home, content, t] = await Promise.all([
    getEmployerHome(),
    getSiteContent(),
    getTranslations('DashboardHome.employer'),
  ]);
  const steps = t.raw('steps') as Step[];
  const none = t('none');

  return (
    <div className="flex flex-col gap-2xl px-lg py-2xl lg:px-2xl">
      <DashboardGreeting name={user.displayName} />

      <section className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl">
        <div className="flex flex-col gap-sm">
          <Badge tone="success" className="gap-xs self-start">
            <CheckCircle2 className="size-3.5" strokeWidth={1.75} aria-hidden />
            {t('approved')}
          </Badge>
          <h2 className="text-h3 text-on-surface">{t('welcome', { name: home.name })}</h2>
          <p className="text-body-md text-on-surface-variant">{t('intro')}</p>
        </div>
        <div className="flex flex-col gap-md rounded-lg bg-surface-alt p-lg">
          <h3 className="text-label text-on-surface">{t('details')}</h3>
          <dl className="grid gap-md sm:grid-cols-2 lg:grid-cols-3">
            <Fact label={t('type')}>{t(`types.${home.type}`)}</Fact>
            <Fact label={t('contactPerson')}>{home.contactPerson}</Fact>
            <Fact label={t('email')}>{home.email ?? none}</Fact>
            <Fact label={t('phone')}>{home.phone ? formatPhone(home.phone) : none}</Fact>
            <Fact label={t('website')}>
              {home.website ? (
                <a
                  href={home.website}
                  target="_blank"
                  rel="noreferrer"
                  className="break-all text-primary hover:underline focus-ring"
                >
                  {home.website.replace(/^https?:\/\//, '')}
                </a>
              ) : (
                none
              )}
            </Fact>
            <Fact label={t('approvedOn')}>
              {home.approvedAt ? formatDate(home.approvedAt) : none}
            </Fact>
          </dl>
        </div>
      </section>

      <section className="flex flex-col gap-lg rounded-lg border border-outline bg-surface p-lg sm:p-xl">
        <div className="flex flex-wrap items-center gap-sm">
          <h2 className="text-h3 text-on-surface">{t('hireTitle')}</h2>
          <Badge tone="neutral">{t('soonBadge')}</Badge>
        </div>
        <p className="text-body-md text-on-surface-variant">{t('hireText')}</p>
        <ol className="grid gap-md sm:grid-cols-2 xl:grid-cols-4">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="flex flex-col gap-xs rounded-lg border border-outline bg-surface-alt p-lg"
            >
              <span className="text-overline text-secondary uppercase">
                {t('step', { number: index + 1 })}
              </span>
              <span className="text-label text-on-surface">{step.title}</span>
              <span className="text-body-sm text-on-surface-variant">{step.text}</span>
            </li>
          ))}
        </ol>
        <p className="text-body-sm text-on-surface-variant">{t('feeNote')}</p>
      </section>

      <section className="flex flex-col gap-md rounded-lg border border-outline bg-surface p-lg sm:flex-row sm:items-center sm:justify-between sm:p-xl">
        <div className="flex items-center gap-md">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-container text-primary">
            <Headphones className="size-5" strokeWidth={1.75} aria-hidden />
          </span>
          <p className="text-body-sm text-on-surface">
            {t('questions', {
              phone: formatPhone(content.contact.phone),
              email: content.contact.email,
            })}
          </p>
        </div>
        <Link href="/contact" className={buttonVariants({ variant: 'secondary', size: 'compact' })}>
          {t('contactUs')}
        </Link>
      </section>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-xs">
      <dt className="text-caption text-on-surface-variant">{label}</dt>
      <dd className="text-body-sm break-words text-on-surface">{children}</dd>
    </div>
  );
}
