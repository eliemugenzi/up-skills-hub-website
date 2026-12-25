import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountLabels } from './account';
import { MobileNav } from './mobile-nav';
import { NavLinks } from './nav-links';

const logout = vi.fn();
vi.mock('@/app/(auth)/actions', () => ({ logout: () => logout() }));
vi.mock('next/navigation', () => ({ usePathname: () => '/' }));

const labels: AccountLabels = {
  menu: 'Your account',
  dashboard: 'My Dashboard',
  logout: 'Log out',
  signedInAs: 'Signed in as',
};
const account = { name: 'Aline Uwase', dashboardHref: '/trainee' };
const items = [
  { href: '/', label: 'Home' },
  { href: '/contact', label: 'Contact' },
];
const mobileLabels = {
  open: 'Open menu',
  close: 'Close menu',
  title: 'Menu',
  hireTalent: 'Hire Talent',
  joinTraining: 'Join Training',
};

beforeEach(() => {
  logout.mockReset();
  // jsdom has no <dialog> methods; the mobile menu is a Dialog.
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
});

describe('Header account (FR-GLB-04)', () => {
  it('shows the name in the desktop nav, opening My Dashboard and Log out', () => {
    render(<NavLinks items={items} label="Main" account={account} accountLabels={labels} />);
    const button = screen.getByRole('button', { name: 'Aline Uwase' });
    expect(button).toHaveAttribute('aria-haspopup', 'menu');
    fireEvent.click(button);
    const menu = screen.getByRole('menu', { name: 'Your account' });
    expect(within(menu).getByRole('menuitem', { name: 'My Dashboard' })).toHaveAttribute(
      'href',
      '/trainee',
    );
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Log out' }));
    expect(logout).toHaveBeenCalledOnce();
  });

  it('shows no account menu for visitors', () => {
    render(<NavLinks items={items} label="Main" accountLabels={labels} />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows who is signed in at the end of the mobile menu', () => {
    render(
      <MobileNav items={items} labels={mobileLabels} account={account} accountLabels={labels} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    const section = screen.getByRole('region', { name: 'Your account' });
    expect(section).toHaveTextContent('Signed in as Aline Uwase');
    expect(within(section).getByRole('link', { name: 'My Dashboard' })).toHaveAttribute(
      'href',
      '/trainee',
    );
    expect(within(section).getByRole('button', { name: 'Log out' })).toHaveAttribute(
      'type',
      'submit',
    );
  });

  it('shows only the header buttons the user gets', () => {
    render(
      <MobileNav
        items={items}
        labels={mobileLabels}
        actions={{ hireTalent: true, joinTraining: false }}
        account={account}
        accountLabels={labels}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    expect(screen.getByRole('link', { name: 'Hire Talent' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Join Training' })).toBeNull();
  });
});
