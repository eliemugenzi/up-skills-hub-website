import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Teach tailwind-merge the DESIGN.md token names from globals.css, so that
// for example `p-lg` overrides `p-xl` and `text-h4` does not clash with
// `text-on-surface`.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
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
        'body-md',
        'body-sm',
        'label',
        'caption',
        'overline',
      ],
      spacing: ['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl'],
      radius: ['sm', 'md', 'lg', 'xl'],
      container: ['content', 'prose', 'form', 'form-wide', 'auth', 'sidebar', 'search', 'document'],
      shadow: ['card-hover', 'overlay'],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
