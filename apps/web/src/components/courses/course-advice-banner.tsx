import { MessageCircle } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { ButtonLink } from '@/components/ui/button';
import { IconCircle } from '@/components/ui/icon-circle';
import { Container } from '@/components/ui/section';

/** "Not sure which course fits you?" banner at the foot of the Courses page. */
export async function CourseAdviceBanner() {
  const t = await getTranslations('Courses.advice');
  return (
    <section
      aria-labelledby="course-advice-title"
      className="border-t border-outline bg-surface-alt py-4xl"
    >
      <Container>
        <div className="flex flex-col justify-between gap-xl rounded-xl border border-outline bg-surface p-xl sm:p-2xl lg:flex-row lg:items-center">
          <div className="flex flex-col items-start gap-lg sm:flex-row">
            <IconCircle>
              <MessageCircle strokeWidth={1.75} aria-hidden />
            </IconCircle>
            <div className="flex flex-col gap-xs">
              <h2 id="course-advice-title" className="text-h3 text-on-surface">
                {t('title')}
              </h2>
              <p className="max-w-prose text-body-md text-on-surface-variant">{t('text')}</p>
            </div>
          </div>
          <ButtonLink href="/contact" variant="secondary" className="shrink-0">
            {t('action')}
          </ButtonLink>
        </div>
      </Container>
    </section>
  );
}
