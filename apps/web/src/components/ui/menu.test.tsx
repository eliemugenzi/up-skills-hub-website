import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Menu } from './menu';

const setup = () => {
  const onCopy = vi.fn();
  const onDelete = vi.fn();
  render(
    <Menu
      label="More actions for Frontend"
      items={[
        { label: 'Edit', href: '/admin/programs/1' },
        { label: 'Duplicate', onSelect: onCopy },
        { label: 'Delete', tone: 'danger', onSelect: onDelete },
      ]}
    />,
  );
  return {
    onCopy,
    onDelete,
    button: screen.getByRole('button', { name: 'More actions for Frontend' }),
  };
};

describe('Menu', () => {
  it('opens on click, focuses the first item and moves with the arrow keys', () => {
    const { button } = setup();
    expect(button).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const items = screen.getAllByRole('menuitem');
    expect(items[0]).toHaveFocus();
    expect(items[0]).toHaveAttribute('href', '/admin/programs/1');
    fireEvent.keyDown(items[0]!, { key: 'ArrowDown' });
    expect(items[1]).toHaveFocus();
    fireEvent.keyDown(items[1]!, { key: 'ArrowUp' });
    fireEvent.keyDown(items[0]!, { key: 'ArrowUp' });
    expect(items[2]).toHaveFocus();
  });

  it('runs an action, closes and gives focus back to the button', () => {
    const { button, onCopy } = setup();
    fireEvent.click(button);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Duplicate' }));
    expect(onCopy).toHaveBeenCalledOnce();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it('closes on Escape and on a click outside', () => {
    const { button } = setup();
    fireEvent.click(button);
    fireEvent.keyDown(screen.getAllByRole('menuitem')[0]!, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(button).toHaveFocus();
    fireEvent.click(button);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});
