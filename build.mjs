import { execFileSync } from 'node:child_process';
import { cp, rm } from 'node:fs/promises';

execFileSync(process.execPath, ['tools/verify-site.mjs', 'site'], {
  stdio: 'inherit',
});

await rm('dist', { recursive: true, force: true });
await cp('site', 'dist', { recursive: true });

execFileSync(process.execPath, ['tools/verify-site.mjs', 'dist'], {
  stdio: 'inherit',
});

console.log('copied site/ to dist/ without rewriting application files');
