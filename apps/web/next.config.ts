import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const apiUrl = process.env.API_URL ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // src/i18n/request.ts reads messages/ from disk at runtime.
  outputFileTracingIncludes: { '/**': ['./messages/**/*'] },
  experimental: {
    // FR-INT-03: a CV and a cover letter of up to 5 MB each, plus the form fields.
    serverActions: { bodySizeLimit: '11mb' },
  },
  async rewrites() {
    // Browser calls go to /api/* on the web origin and are forwarded to the
    // NestJS API, so auth cookies stay first-party (SameSite) with no CORS.
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
};

export default createNextIntlPlugin('./src/i18n/request.ts')(nextConfig);
