'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';
import type { AccountLabels, HeaderAccount } from './account';
import { AccountMenu } from './account-menu';
import { isActive } from './nav-items';

/**
 * Desktop navigation links; the current section is green with a 2px underline
 * (DESIGN.md §6). A signed-in user's name and menu end the list in place of
 * "Login" (FR-GLB-04).
 */
export function NavLinks({
  items,
  label,
  account,
  accountLabels,
}: {
  items: { href: string; label: string }[];
  label: string;
  account?: HeaderAccount | null;
  accountLabels: AccountLabels;
}) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="hidden xl:block">
      <ul className="flex items-center gap-md">
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex h-11 items-center border-b-2 text-label whitespace-nowrap transition-colors duration-120 ease-out focus-ring',
                  active
                    ? 'border-primary text-primary'
                    : 'border-transparent text-on-surface hover:text-primary',
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
        {account ? (
          <li>
            <AccountMenu account={account} labels={accountLabels} />
          </li>
        ) : null}
      </ul>
    </nav>
  );
}
