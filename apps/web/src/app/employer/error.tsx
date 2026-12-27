'use client';

import { PageError } from '@/components/layout/page-error';

/** A dashboard page that could not load (usually the API is down); the sidebar stays. */
export default function EmployerError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <PageError {...props} as="div" />;
}
