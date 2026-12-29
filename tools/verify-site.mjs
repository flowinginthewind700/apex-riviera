import { createHash } from 'node:crypto';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';

const root = resolve(process.argv[2] ?? 'site');
const manifestPath = join(root, 'capture-manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(fullPath)));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(manifest.version === 1, 'unsupported manifest version');
assert(
  manifest.sourceUrl === 'https://apex-riviera.vercel.app/',
  'unexpected capture source',
);
assert(
  Array.isArray(manifest.records) && manifest.records.length > 0,
  'manifest has no file records',
);

const actualFiles = (await walk(root))
  .map((fullPath) => relative(root, fullPath).split(sep).join('/'))
  .filter((path) => path !== 'capture-manifest.json')
  .sort();
const recordedFiles = manifest.records
  .map((record) => record.path)
  .sort();

assert(
  JSON.stringify(actualFiles) === JSON.stringify(recordedFiles),
  'site file list does not match capture-manifest.json',
);

let totalBytes = 0;
for (const record of manifest.records) {
  const fullPath = resolve(root, record.path);
  const info = await stat(fullPath);
  const bytes = await readFile(fullPath);
  const digest = createHash('sha256').update(bytes).digest('hex');

  assert(info.size === record.bytes, `${record.path}: byte count mismatch`);
  assert(digest === record.sha256, `${record.path}: SHA-256 mismatch`);
  totalBytes += bytes.length;
}

assert(
  totalBytes === manifest.totalIncludedBytes,
  'manifest totalIncludedBytes does not match file contents',
);
assert(
  manifest.records.length === manifest.includedFiles,
  'manifest includedFiles count is inconsistent',
);

console.log(
  `verified ${manifest.records.length} files (${totalBytes} bytes) in ${root}`,
);
