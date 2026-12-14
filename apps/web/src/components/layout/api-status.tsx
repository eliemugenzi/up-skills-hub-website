import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { serverApi } from '@/lib/api/server';

/** Shows whether the web app can reach the API and the API can reach Postgres. */
export async function ApiStatus() {
  const t = await getTranslations('Home');
  const api = await serverApi();
  // A 503 still carries a health body (database down); a network error has none.
  const health = await api
    .GET('/api/health')
    .then(({ data, error }) => data ?? error)
    .catch(() => undefined);

  const status = !health
    ? { tone: 'error' as const, label: t('apiDown') }
    : health.status === 'ok'
      ? { tone: 'success' as const, label: t('apiOk') }
      : { tone: 'warning' as const, label: t('apiDatabaseDown') };

  return (
    <div className="flex items-center gap-3">
      <span className="text-label">{t('apiStatus')}</span>
      <Badge tone={status.tone}>{status.label}</Badge>
    </div>
  );
}
