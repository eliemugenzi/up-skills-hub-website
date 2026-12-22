import path from 'node:path';

/** Seeded accounts (apps/api/src/database/seed.ts). */
export const PASSWORD = process.env.SEED_PASSWORD ?? 'Kigali2026';
export const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? 'admin@upskillshub.rw';

/** Where admin.setup.ts saves the signed-in admin's cookies (git-ignored). */
export const ADMIN_STATE = path.join(__dirname, '.auth', 'admin.json');
