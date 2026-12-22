'use client';

import { Eye, EyeOff } from 'lucide-react';
import { type ComponentProps, useState } from 'react';
import { cn } from '@/lib/cn';
import { controlClasses } from './field';

/**
 * 48px password input with a show/hide button (DESIGN.md §6 Forms). The
 * button is a real, labelled toggle with a 44px target, reachable by keyboard.
 */
export function PasswordInput({
  className,
  showLabel,
  hideLabel,
  ...props
}: Omit<ComponentProps<'input'>, 'type'> & { showLabel: string; hideLabel: string }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className={cn('relative', className)}>
      <input
        type={visible ? 'text' : 'password'}
        className={cn(controlClasses, 'h-12 pr-14')}
        autoCapitalize="none"
        spellCheck={false}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        aria-label={visible ? hideLabel : showLabel}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0.5 my-auto flex size-11 items-center justify-center rounded-md text-on-surface-variant transition-colors duration-120 ease-out hover:text-on-surface focus-ring"
      >
        <Icon className="size-5" strokeWidth={1.75} aria-hidden />
      </button>
    </div>
  );
}
