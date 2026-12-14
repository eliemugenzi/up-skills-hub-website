'use client';

import { CircleCheck } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';
import { IconCircle } from '@/components/ui/icon-circle';

/**
 * Confirmation that replaces an application form once it is sent (P4
 * feedback state). The heading takes focus so screen readers announce it.
 */
export function ApplicationSuccess({
  title,
  text,
  nextTitle,
  steps,
  actions,
}: {
  title: string;
  text: ReactNode;
  nextTitle: string;
  steps: { title: string; text: string }[];
  actions: ReactNode;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);

  return (
    <div className="flex flex-col items-center gap-2xl text-center">
      <IconCircle size="lg" tone="success" className="[&_svg]:size-9">
        <CircleCheck strokeWidth={1.75} aria-hidden />
      </IconCircle>
      <div className="flex max-w-prose flex-col gap-sm">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-h2-mobile text-balance text-on-surface outline-none lg:text-h2"
        >
          {title}
        </h1>
        <p className="text-body-lg text-pretty text-on-surface-variant">{text}</p>
      </div>
      <div className="flex w-full flex-col gap-lg rounded-lg border border-outline bg-surface-alt p-lg text-left sm:p-xl">
        <h2 className="text-h4 text-on-surface">{nextTitle}</h2>
        <ol className="flex flex-col gap-md">
          {steps.map((step, index) => (
            <li key={step.title} className="flex items-start gap-md">
              <span
                aria-hidden
                className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-caption text-on-primary"
              >
                {index + 1}
              </span>
              <span className="flex flex-col">
                <span className="text-label text-on-surface">{step.title}</span>
                <span className="text-body-sm text-on-surface-variant">{step.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-md">{actions}</div>
    </div>
  );
}
