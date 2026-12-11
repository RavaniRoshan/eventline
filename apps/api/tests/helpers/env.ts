import { config } from 'dotenv';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

function findRepoRoot(start: string): string | null {
  let directory = start;
  for (;;) {
    if (existsSync(join(directory, '.env'))) return directory;
    const parent = dirname(directory);
    if (parent === directory) return null;
    directory = parent;
  }
}

const repoRoot = findRepoRoot(dirname(fileURLToPath(import.meta.url)));
if (repoRoot) {
  config({ path: join(repoRoot, '.env'), quiet: true });
}

export function databaseUrlForTests(): string {
  const testUrl = process.env.TEST_DATABASE_URL;
  if (!testUrl) {
    throw new Error('TEST_DATABASE_URL is required to run the API test suite');
  }
  const databaseName = new URL(testUrl).pathname.replace(/^\//, '');
  if (!databaseName.endsWith('_test')) {
    throw new Error(
      `Refusing to run tests against "${databaseName}": the database name must end with _test`,
    );
  }
  return testUrl;
}

process.env.DATABASE_URL = databaseUrlForTests();
