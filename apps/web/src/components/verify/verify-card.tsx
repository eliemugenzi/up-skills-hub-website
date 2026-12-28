import Image from 'next/image';
import { type ReactNode } from 'react';
import { EMBLEM_SRC } from '@/components/brand/logo';
import { Section } from '@/components/ui/section';
import { cn } from '@/lib/cn';

/** S7's centred white card on the light page, used by every /verify state. */
export function VerifyCard({
  icon,
  children,
  className,
}: {
  /** An IconCircle; the Up Skills Hub emblem when left out. */
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Section tone="alt">
      <div
        className={cn(
          'mx-auto flex w-full max-w-prose flex-col items-center gap-lg rounded-lg border border-outline bg-surface p-xl text-center sm:p-2xl',
          className,
        )}
      >
        {icon ?? (
          <Image
            src={EMBLEM_SRC}
            alt=""
            width={64}
            height={64}
            className="size-16 rounded-full border border-outline object-contain"
          />
        )}
        {children}
      </div>
    </Section>
  );
}
