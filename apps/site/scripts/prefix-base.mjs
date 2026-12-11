import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = process.env.SITE_BASE ?? '/';
if (base === '/') process.exit(0);

const prefix = base.endsWith('/') ? base.slice(0, -1) : base;
const dist = fileURLToPath(new URL('../dist', import.meta.url));
let rewritten = 0;

async function rewriteFile(path) {
  const html = await readFile(path, 'utf8');
  const next = html.replace(/(href|src)="(\/(?!\/)[^"]*)"/g, (match, attribute, url) => {
    if (url === prefix || url.startsWith(`${prefix}/`)) return match;
    return `${attribute}="${prefix}${url}"`;
  });
  if (next !== html) {
    await writeFile(path, next);
    rewritten += 1;
  }
}

async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await walk(path);
    else if (entry.name.endsWith('.html')) await rewriteFile(path);
  }
}

await walk(dist);
console.log(`Rewrote root-absolute URLs with base ${prefix} in ${rewritten} HTML file(s).`);
