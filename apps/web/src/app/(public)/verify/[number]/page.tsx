import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { VerificationProblem, VerificationResult } from '@/components/verify/verification-result';
import { verifyCertificate } from '@/lib/data/verify';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Verify.meta');
  // A result names a person: it is for whoever holds the link, not for search engines.
  return { title: t('resultTitle'), robots: { index: false, follow: false } };
}

type Params = Promise<{ number: string }>;

/**
 * S7 result at /verify/{number}: the address printed in every certificate's
 * QR code (FR-CRT-20, FR-CRT-38). Rendered on the server; the API applies
 * the per-visitor rate limit (FR-CRT-42).
 */
export default async function VerifyResultPage({ params }: { params: Params }) {
  const { number } = await params;
  let decoded = number;
  try {
    decoded = decodeURIComponent(number);
  } catch {
    // A malformed address is simply a number that matches nothing.
  }
  const outcome = await verifyCertificate(decoded);
  return outcome.kind === 'ok' ? (
    <VerificationResult result={outcome.data} />
  ) : (
    <VerificationProblem kind={outcome.kind} />
  );
}
