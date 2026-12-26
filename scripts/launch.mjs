/** Starts the dev servers from any folder. */
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
await import('./dev.mjs');
