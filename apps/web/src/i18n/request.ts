import { getRequestConfig } from 'next-intl/server';

/**
 * English only at launch (SRD Q9). Kinyarwanda and French are added by
 * creating messages/rw.json and messages/fr.json and choosing the locale here.
 */
export default getRequestConfig(async () => {
  const locale = 'en';
  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
