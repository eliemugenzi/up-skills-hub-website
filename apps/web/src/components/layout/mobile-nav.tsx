'use client';

import { Menu } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { ButtonLink } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { cn } from '@/lib/cn';
import { HEADER_ACTIONS, isActive } from './nav-items';

/**
 * Hamburger menu under 1280px (FR-GLB-03, DESIGN.md §6: full-screen drawer).
 * Both header buttons stay at the top of the menu, because they do not fit
 * beside the logo on a 360px screen.
 */
export function MobileNav({
  items,
  labels,
}: {
  items: { href: string; label: string }[];
  labels: { open: string; close: string; title: string; hireTalent: string; joinTraining: string };
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Close the menu when any link inside it is followed.
  const closeOnLink = (event: React.MouseEvent) => {
    if ((event.target as HTMLElement).closest('a')) setOpen(false);
  };

  return (
    <div className="xl:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={labels.open}
        aria-expanded={open}
        className="inline-flex size-11 items-center justify-center rounded-md text-on-surface hover:bg-surface-alt focus-ring"
      >
        <Menu className="size-6" strokeWidth={1.75} aria-hidden />
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={labels.title}
        closeLabel={labels.close}
        variant="full"
      >
        <div className="flex flex-col gap-xl" onClick={closeOnLink}>
          <div className="grid grid-cols-1 gap-sm sm:grid-cols-2">
            <ButtonLink href={HEADER_ACTIONS.hireTalent} variant="accent" fullWidth>
              {labels.hireTalent}
            </ButtonLink>
            <ButtonLink href={HEADER_ACTIONS.joinTraining} fullWidth>
              {labels.joinTraining}
            </ButtonLink>
          </div>
          <nav aria-label={labels.title}>
            <ul className="flex flex-col">
              {items.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href} className="border-b border-outline">
                    <Link
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex h-14 items-center text-h4 focus-ring',
                        active ? 'text-primary' : 'text-on-surface hover:text-primary',
                      )}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </Dialog>
    </div>
  );
}
