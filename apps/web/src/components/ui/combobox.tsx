'use client';

import { Check, ChevronDown } from 'lucide-react';
import { type AriaAttributes, useEffect, useId, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { controlClasses } from './field';

export type ComboboxOption = { value: string; label: string };

/** Lower case, no accents, so "cote" finds "Côte d'Ivoire". */
function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('en');
}

/**
 * Options matching the typed text: labels that start with it first, then
 * labels where a later word starts with it, then any other match.
 */
export function filterOptions(options: ComboboxOption[], query: string): ComboboxOption[] {
  const needle = fold(query.trim());
  if (!needle) return options;
  const rank = (label: string) => {
    const folded = fold(label);
    if (folded.startsWith(needle)) return 0;
    if (folded.split(/[\s(-]+/).some((word) => word.startsWith(needle))) return 1;
    return folded.includes(needle) ? 2 : -1;
  };
  return options
    .map((option) => ({ option, rank: rank(option.label) }))
    .filter(({ rank }) => rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .map(({ option }) => option);
}

/**
 * A searchable single-choice dropdown (WAI-ARIA combobox with a listbox
 * popup) for long lists such as countries. Type to filter; ↑/↓ move, Enter
 * chooses, Escape closes. Only listed values can be chosen: leaving the
 * field puts the chosen option's label back. 48px tall like every input
 * (DESIGN.md §6 Forms).
 */
export function Combobox({
  id,
  options,
  value,
  onChange,
  onBlur,
  name,
  placeholder,
  noResultsText,
  className,
  ...aria
}: {
  id: string;
  options: ComboboxOption[];
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  /** Also submits the value in a hidden input with this name. */
  name?: string;
  placeholder?: string;
  /** Shown in the list when nothing matches. */
  noResultsText: string;
  className?: string;
} & Pick<AriaAttributes, 'aria-invalid' | 'aria-describedby' | 'aria-required'>) {
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const selectedLabel = options.find((option) => option.value === value)?.label ?? '';
  const [query, setQuery] = useState(selectedLabel);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  // While the list is closed the field shows the chosen option.
  const [syncedLabel, setSyncedLabel] = useState(selectedLabel);
  if (!open && selectedLabel !== syncedLabel) {
    setSyncedLabel(selectedLabel);
    setQuery(selectedLabel);
  }

  const matches = open && query !== selectedLabel ? filterOptions(options, query) : options;
  const optionId = (index: number) => `${listId}-option-${index}`;

  useEffect(() => {
    if (!open) return;
    const option = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    // Optional call: not every environment implements scrollIntoView (e.g. jsdom).
    option?.scrollIntoView?.({ block: 'nearest' });
  }, [active, open]);

  function openList() {
    if (open) return;
    const current = options.findIndex((option) => option.value === value);
    setActive(Math.max(current, 0));
    setOpen(true);
  }

  function close() {
    setOpen(false);
    setQuery(selectedLabel);
  }

  function choose(option: ComboboxOption | undefined) {
    if (!option) return;
    onChange(option.value);
    setSyncedLabel(option.label);
    setQuery(option.label);
    setOpen(false);
  }

  return (
    <div className={cn('relative', className)}>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && matches.length ? optionId(active) : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        value={query}
        className={cn(controlClasses, 'h-12 pr-12')}
        onFocus={(event) => event.currentTarget.select()}
        onClick={openList}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!open) return openList();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            setActive((index) => Math.min(Math.max(index + step, 0), matches.length - 1));
          } else if (event.key === 'Home' && open) {
            event.preventDefault();
            setActive(0);
          } else if (event.key === 'End' && open) {
            event.preventDefault();
            setActive(matches.length - 1);
          } else if (event.key === 'Enter' && open) {
            event.preventDefault();
            choose(matches[active]);
          } else if (event.key === 'Escape' && open) {
            event.preventDefault();
            close();
          }
        }}
        onBlur={() => {
          close();
          onBlur?.();
        }}
        {...aria}
      />
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <ChevronDown
        className={cn(
          'pointer-events-none absolute top-1/2 right-lg size-5 -translate-y-1/2 text-on-surface-variant transition-transform duration-120 ease-out',
          open && 'rotate-180',
        )}
        strokeWidth={1.75}
        aria-hidden
      />
      <ul
        ref={listRef}
        id={listId}
        role="listbox"
        aria-labelledby={`${id}-label`}
        hidden={!open}
        className="absolute inset-x-0 top-full z-20 mt-xs max-h-64 overflow-y-auto rounded-md border border-outline bg-surface py-xs shadow-overlay"
      >
        {matches.length ? (
          matches.map((option, index) => {
            const selected = option.value === value;
            return (
              <li
                key={option.value}
                id={optionId(index)}
                data-index={index}
                role="option"
                aria-selected={selected}
                // Keep focus in the input so typing and the keyboard still work.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
                onMouseMove={() => setActive(index)}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center justify-between gap-sm px-lg text-body-md text-on-surface',
                  index === active && 'bg-primary-container text-on-primary-container',
                )}
              >
                {option.label}
                {selected ? (
                  <Check className="size-4 shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
                ) : null}
              </li>
            );
          })
        ) : (
          <li role="presentation" className="px-lg py-md text-body-sm text-on-surface-variant">
            {noResultsText}
          </li>
        )}
      </ul>
    </div>
  );
}
