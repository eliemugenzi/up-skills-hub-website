import globals from 'globals';
import tseslint from 'typescript-eslint';
import base from './base.mjs';

/**
 * NestJS rules. Type imports are not enforced here: Nest's dependency
 * injection reads constructor parameter types at runtime, so converting them
 * to `import type` would break injection.
 */
export default tseslint.config(...base, {
  languageOptions: { globals: { ...globals.node, ...globals.jest } },
  rules: {
    '@typescript-eslint/consistent-type-imports': 'off',
  },
});
