'use client';

import { ServerError } from '@/components/errors/server-error';

/** S5: a page outside the public site and dashboards failed; the full 500 page. */
export default function RootError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ServerError {...props} fullPage />;
}
