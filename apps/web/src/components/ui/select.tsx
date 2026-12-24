'use client';

import { Check, ChevronDown } from 'lucide-react';
import {
  Children,
  type ComponentProps,
  isValidElement,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { cn } from '@/lib/cn';
import { controlClasses } from './field';

type Option = { value: string; label: string; disabled: boolean };

const textOf = (node: ReactNode): string =>
  Children.toArray(node)
    .map((child) =>
      typeof child === 'string' || typeof child === 'number'
        ? String(child)
        : isValidElement<{ children?: ReactNode }>(child)
          ? textOf(child.props.children)
          : '',
    )
    .join('');

/** The `<option>` children (fragments and arrays included) as plain data. */
function optionsOf(children: ReactNode): Option[] {
  const options: Option[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement<{ value?: unknown; disabled?: boolean; children?: ReactNode }>(child)) {
      return;
    }
    if (child.type === 'option') {
      const label = textOf(child.props.children);
      options.push({
        value: child.props.value === undefined ? label : String(child.props.value),
        label,
        disabled: Boolean(child.props.disabled),
      });
    } else {
      options.push(...optionsOf(child.props.children));
    }
  });
  return options;
}

/** The select's own value property (looked up lazily: there is no DOM on the server). */
const nativeValue = () => Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!;

/**
 * A single-choice dropdown in the design system's style (DESIGN.md §7 Forms:
 * 48px, 10px radius, outline border; the list uses the dropdown shadow),
 * following the WAI-ARIA "select-only combobox" pattern: ↑/↓, Home/End and
 * typing a letter move; Enter or Space chooses; Escape closes.
 *
 * It takes the same props as a native `<select>` with `<option>` children, and
 * a hidden native select underneath holds the value, so React Hook Form's
 * register(), plain form posts (filters) and form resets keep working. The
 * `id` and ARIA props go on the visible control, so `<label htmlFor>` names it.
 */
export function Select({
  className,
  children,
  id,
  name,
  value,
  defaultValue,
  disabled,
  required,
  onChange,
  onBlur,
  ref,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
  'aria-required': ariaRequired,
  ...rest
}: ComponentProps<'select'>) {
  const options = optionsOf(children);
  const generatedId = useId();
  const controlId = id ?? `select-${generatedId}`;
  const listId = `${controlId}-listbox`;
  const native = useRef<HTMLSelectElement | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [current, setCurrent] = useState<string>(
    value !== undefined ? String(value) : defaultValue !== undefined ? String(defaultValue) : '',
  );
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [above, setAbove] = useState(false);
  const [listLabel, setListLabel] = useState<string>();
  const typed = useRef({ text: '', at: 0 });

  const selected = value !== undefined ? String(value) : current;
  const selectedIndex = options.findIndex((option) => option.value === selected);
  const shown = options[selectedIndex] ?? options[0];

  /*
   * React Hook Form sets the value through the element (`ref.value = …`, also
   * on reset()) and focuses it on errors; mirror both onto the visible control.
   */
  useLayoutEffect(() => {
    const element = native.current;
    if (!element) return;
    const own = nativeValue();
    Object.defineProperty(element, 'value', {
      configurable: true,
      get: () => own.get!.call(element),
      set: (next: string) => {
        own.set!.call(element, next);
        setCurrent(own.get!.call(element) as string);
      },
    });
    element.focus = () => button.current?.focus();
    return () => {
      delete (element as Partial<HTMLSelectElement>).value;
      delete (element as Partial<HTMLSelectElement>).focus;
    };
  }, []);

  // Uncontrolled: follow the native select (its default, or a changed option list).
  const optionKey = options.map((option) => option.value).join('\n');
  useLayoutEffect(() => {
    if (value === undefined && native.current) setCurrent(native.current.value);
  }, [value, optionKey]);

  const setRefs = useCallback(
    (element: HTMLSelectElement | null) => {
      native.current = element;
      if (typeof ref === 'function') ref(element);
      else if (ref) (ref as { current: HTMLSelectElement | null }).current = element;
    },
    [ref],
  ) as Ref<HTMLSelectElement>;

  const choose = (index: number) => {
    const option = options[index];
    const element = native.current;
    setOpen(false);
    if (!option || option.disabled || !element || option.value === selected) return;
    if (value === undefined) element.value = option.value;
    else nativeValue().set!.call(element, option.value);
    // React's onChange for a select listens to the native change event.
    element.dispatchEvent(new Event('change', { bubbles: true }));
  };

  const openList = (index = selectedIndex) => {
    if (disabled) return;
    const box = button.current?.getBoundingClientRect();
    setAbove(Boolean(box && box.bottom + 300 > window.innerHeight && box.top > 300));
    const label = document.querySelector<HTMLLabelElement>(`label[for="${CSS.escape(controlId)}"]`);
    setListLabel(ariaLabel ?? label?.textContent?.replace(/\s*\*\s*$/, '').trim() ?? undefined);
    setActive(index >= 0 ? index : options.findIndex((option) => !option.disabled));
    setOpen(true);
  };

  const step = (from: number, by: number) => {
    let index = from;
    for (let tries = 0; tries < options.length; tries++) {
      index = Math.min(options.length - 1, Math.max(0, index + by));
      if (!options[index]?.disabled) return index;
      if (index === 0 || index === options.length - 1) break;
    }
    return from;
  };

  const typeahead = (key: string) => {
    const now = Date.now();
    typed.current =
      now - typed.current.at < 600
        ? { text: typed.current.text + key.toLowerCase(), at: now }
        : { text: key.toLowerCase(), at: now };
    const start = open ? active : selectedIndex;
    const order = [...options.keys()].map((offset) => (start + 1 + offset) % options.length);
    const match =
      order.find(
        (index) =>
          !options[index]!.disabled &&
          options[index]!.label.toLowerCase().startsWith(typed.current.text),
      ) ?? -1;
    if (match < 0) return;
    if (open) setActive(match);
    else openList(match);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const { key } = event;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) {
        event.preventDefault();
        openList();
      } else if (key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
        typeahead(key);
      }
      return;
    }
    const moves: Record<string, () => number> = {
      ArrowDown: () => step(active, 1),
      ArrowUp: () => step(active, -1),
      Home: () => step(-1, 1),
      End: () => step(options.length, -1),
      PageDown: () => step(Math.min(options.length - 1, active + 9), 1),
      PageUp: () => step(Math.max(0, active - 9), -1),
    };
    if (moves[key]) {
      event.preventDefault();
      setActive(moves[key]());
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      choose(active);
    } else if (key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    } else if (key === 'Tab') {
      setOpen(false);
    } else if (key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
      typeahead(key);
    }
  };

  useEffect(() => {
    if (!open) return;
    list.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView?.({ block: 'nearest' });
  }, [open, active]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!button.current?.contains(target) && !list.current?.contains(target)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  return (
    <div className={cn('relative', className)}>
      <select
        ref={setRefs}
        name={name}
        value={value}
        defaultValue={defaultValue}
        disabled={disabled}
        required={required}
        onChange={onChange}
        onBlur={onBlur}
        aria-hidden
        tabIndex={-1}
        className="sr-only"
        {...rest}
      >
        {children}
      </select>
      <button
        ref={button}
        id={controlId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        aria-required={ariaRequired ?? (required || undefined)}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        onBlur={() => {
          setOpen(false);
          // React Hook Form marks the field touched from the select's blur.
          native.current?.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        }}
        className={cn(controlClasses, 'flex h-12 items-center pr-12 text-left')}
      >
        <span className="truncate">{shown?.label}</span>
      </button>
      <ChevronDown
        className={cn(
          'pointer-events-none absolute top-1/2 right-lg size-5 -translate-y-1/2 text-on-surface-variant motion-safe:transition-transform motion-safe:duration-120 motion-safe:ease-out',
          open && 'rotate-180',
        )}
        strokeWidth={1.75}
        aria-hidden
      />
      <ul
        ref={list}
        id={listId}
        role="listbox"
        aria-label={open ? listLabel : undefined}
        hidden={!open}
        className={cn(
          'absolute right-0 left-0 z-30 max-h-72 overflow-y-auto rounded-md border border-outline bg-surface py-xs shadow-overlay',
          above ? 'bottom-full mb-xs' : 'top-full mt-xs',
        )}
      >
        {options.map((option, index) => {
          const isSelected = index === selectedIndex;
          return (
            <li
              key={`${option.value}-${index}`}
              id={`${listId}-${index}`}
              data-index={index}
              role="option"
              aria-selected={isSelected}
              aria-disabled={option.disabled || undefined}
              // Keep focus on the control, which owns the keyboard.
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => !option.disabled && setActive(index)}
              onClick={() => choose(index)}
              className={cn(
                'flex min-h-11 cursor-pointer items-center justify-between gap-sm px-lg py-sm text-body-md',
                isSelected ? 'text-label text-primary' : 'text-on-surface',
                index === active && 'bg-surface-alt',
                option.disabled && 'cursor-not-allowed opacity-40',
              )}
            >
              <span>{option.label}</span>
              {isSelected ? (
                <Check className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
