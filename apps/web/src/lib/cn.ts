import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Teach tailwind-merge about the DESIGN.md font sizes so that, for example,
// `text-h4` and `text-on-surface` are not treated as conflicting classes.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        {
          text: [
            'display',
            'display-mobile',
            'h1',
            'h1-mobile',
            'h2',
            'h2-mobile',
            'h3',
            'h4',
            'body-lg',
            'body',
            'body-sm',
            'label',
            'caption',
            'overline',
          ],
        },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
