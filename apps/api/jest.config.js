/** Unit tests: *.spec.ts next to the code they test. */
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      { tsconfig: '<rootDir>/../tsconfig.json', diagnostics: { ignoreCodes: [151002] } },
    ],
  },
  collectCoverageFrom: ['**/*.ts', '!main.ts', '!**/migrations/**'],
  coverageDirectory: '../coverage',
  testEnvironment: 'node',
};
