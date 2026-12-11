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
