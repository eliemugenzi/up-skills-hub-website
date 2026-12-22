import { PASSWORD_RULES, passwordStrength } from '@up-skills-hub/shared';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';

const barColour = ['bg-outline', 'bg-error', 'bg-warning', 'bg-success', 'bg-success'] as const;

/**
 * FR-AUTH-03 live feedback under a new password: a 4-step strength bar and
 * the rule checklist, from the same rules the API enforces. Each rule says
 * "done" or "not yet" in words, not only with colour.
 */
export function PasswordRules({ value, id }: { value: string; id: string }) {
  const t = useTranslations('Auth.password');
  const score = passwordStrength(value);
  return (
    <div id={id} className="flex flex-col gap-sm">
      <div className="flex flex-col gap-xs">
        <div className="grid grid-cols-4 gap-xs" aria-hidden>
          {[1, 2, 3, 4].map((step) => (
            <span
              key={step}
              className={cn(
                'h-1.5 rounded-full transition-colors duration-120 ease-out',
                score >= step ? barColour[score] : 'bg-outline',
              )}
            />
          ))}
        </div>
        <p className="flex justify-between text-caption text-on-surface-variant">
          <span>{t('strength')}</span>
          <span aria-live="polite" className={cn(score >= 3 && 'text-success')}>
            {t(`strengthLevels.${score}` as 'strengthLevels.0')}
          </span>
        </p>
      </div>
      <ul aria-label={t('rulesLabel')} className="flex flex-col gap-xs">
        {PASSWORD_RULES.map((rule) => {
          const met = rule.test(value);
          return (
            <li
              key={rule.key}
              className={cn(
                'flex items-center gap-sm text-caption',
                met ? 'text-success' : 'text-on-surface-variant',
              )}
            >
              <span
                className={cn(
                  'flex size-4 items-center justify-center rounded-full',
                  met ? 'bg-success-container' : 'border border-outline',
                )}
                aria-hidden
              >
                {met ? <Check className="size-3" strokeWidth={2.5} /> : null}
              </span>
              {t(`rules.${rule.key}`)}
              <span className="sr-only">: {met ? t('ruleMet') : t('ruleNotMet')}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
