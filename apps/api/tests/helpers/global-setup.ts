import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { databaseUrlForTests } from './env.js';

export default function globalSetup(): void {
  const apiRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const prismaBinary = join(apiRoot, '..', '..', 'node_modules', '.bin', 'prisma');
  execFileSync(prismaBinary, ['migrate', 'deploy'], {
    cwd: apiRoot,
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: databaseUrlForTests() },
  });
}
