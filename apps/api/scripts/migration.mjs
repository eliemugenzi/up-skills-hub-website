// Wrapper so migrations can be named on the command line:
//   pnpm --filter api db:migration:generate AddUsers
//   pnpm --filter api db:migration:create SeedSkills
import { execFileSync } from 'node:child_process';

const [command, name] = process.argv.slice(2);
if (!['generate', 'create'].includes(command) || !name || !/^[A-Za-z][A-Za-z0-9]*$/.test(name)) {
  console.error(
    'Usage: db:migration:generate <PascalCaseName> | db:migration:create <PascalCaseName>',
  );
  process.exit(1);
}

const path = `src/database/migrations/${name}`;
const args =
  command === 'generate'
    ? ['migration:generate', '-d', 'dist/database/data-source.js', '--pretty', path]
    : ['migration:create', path];

execFileSync('typeorm', args, { stdio: 'inherit' });
