import { Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';

/**
 * "Start Anytime" pill in the green container colour (DESIGN.md §3 and §7).
 */
export function StartAnytimeBadge({
  withIcon = false,
  className,
}: {
  withIcon?: boolean;
  className?: string;
}) {
  const common = useTranslations('Common');
  return (
    <Badge tone="growth" className={cn('gap-xs', className)}>
      {withIcon ? <Sparkles className="size-3.5" strokeWidth={1.75} aria-hidden /> : null}
      {common('startAnytime')}
    </Badge>
  );
}
