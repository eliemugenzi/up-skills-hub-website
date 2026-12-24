import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

// Read when the app is BUILT: rewrites() below is written into the build, so
// on Railway API_URL must be a service variable before the build runs.
// A production build without it would quietly send every /api call to
// localhost, so it fails instead.
const apiUrl = process.env.API_URL ?? 'http://localhost:4000';
if (!process.env.API_URL && process.env.NODE_ENV === 'production') {
  throw new Error(
    'API_URL is not set. Set it before building, e.g. http://api.railway.internal:4000 on Railway.',
  );
}

const nextConfig: NextConfig = {
  // The Playwright server (playwright.config.ts) builds into its own folder, so
  // it can run beside the dev server: Next allows one `next dev` per folder.
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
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
