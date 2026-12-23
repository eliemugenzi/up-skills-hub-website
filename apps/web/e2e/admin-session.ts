import path from 'node:path';

/**
 * The tests' own admin, kept ready by ensureTestAdmin (e2e/test-admin.ts).
 * Not the seeded dev admin, whose password people change while testing.
 */
export const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? 'e2e-admin@example.com';
export const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? 'E2eAdmin2026';
export const ADMIN_NAME = 'E2E Admin';

/** Where admin.setup.ts saves the signed-in admin's cookies (git-ignored). */
export const ADMIN_STATE = path.join(__dirname, '.auth', 'admin.json');
