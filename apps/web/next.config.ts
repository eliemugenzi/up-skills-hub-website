import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const apiUrl = process.env.API_URL ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // src/i18n/request.ts reads messages/ from disk at runtime.
  outputFileTracingIncludes: { '/**': ['./messages/**/*'] },
  experimental: {
    // P4 registration: a payment screenshot and a recommendation letter of up to 5 MB each.
    serverActions: { bodySizeLimit: '11mb' },
  },
  async redirects() {
    // Trainees and interns now share one registration form at /register.
    return [
      {
        source: '/courses/:slug/apply',
        destination: '/register?program=:slug',
        permanent: true,
      },
      { source: '/internship/apply', destination: '/register?track=internship', permanent: true },
    ];
  },
  async rewrites() {
    // Browser calls go to /api/* on the web origin and are forwarded to the
    // NestJS API, so auth cookies stay first-party (SameSite) with no CORS.
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
};

export default createNextIntlPlugin('./src/i18n/request.ts')(nextConfig);
