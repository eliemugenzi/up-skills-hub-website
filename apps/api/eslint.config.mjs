import nest from '@up-skills-hub/config/eslint/nest';

export default [...nest, { ignores: ['scripts/**', 'jest.config.js', 'test/jest-e2e.config.js'] }];
