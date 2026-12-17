// Bundles the TypeScript tests with esbuild (ships with Vite) and runs them with node:test.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
await build({
  entryPoints: ['tests/logic.test.ts'], bundle: true, platform: 'node', format: 'esm', outfile: 'tests/.out/logic.test.mjs',
  define: { 'import.meta.env': '{"VITE_SUPABASE_URL":"","VITE_SUPABASE_ANON_KEY":""}' }, logLevel: 'error',
});
execFileSync(process.execPath, ['--test', 'tests/.out/logic.test.mjs'], { stdio: 'inherit' });
