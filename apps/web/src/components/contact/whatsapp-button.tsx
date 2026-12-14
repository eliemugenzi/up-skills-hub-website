import { MessageCircle } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/cn';

/** wa.me wants the number in international form with digits only. */
export function whatsappHref(number: string): string {
  return `https://wa.me/${number.replace(/\D/g, '')}`;
}

/**
 * FR-CNT-03 (Could): floating "Chat on WhatsApp" link, bottom right. Shown
 * only when the Admin has set a WhatsApp number. Styled as a secondary
 * button so the form's "Send message" stays the one primary action.
 */
export async function WhatsAppButton({ number }: { number: string }) {
  const t = await getTranslations('Contact.whatsapp');
  return (
    <a
      href={whatsappHref(number)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t('ariaLabel')}
      className={cn(
        buttonVariants({ variant: 'secondary' }),
        'fixed right-lg bottom-lg z-40 rounded-full px-lg shadow-overlay sm:right-xl sm:bottom-xl',
      )}
    >
      <MessageCircle className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
      {t('label')}
    </a>
  );
}
