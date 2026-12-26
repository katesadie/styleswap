/** Runs the server and the website together: `npm run dev`. */
import { spawn } from 'node:child_process';
const run = (...args) => spawn(process.execPath, args, { stdio: 'inherit', env: { ...process.env, API_PORT: '8787' } });
const kids = [run('--watch-path=server', '--watch-path=shared', 'server/index.ts'), run('node_modules/vite/bin/vite.js')];
const stop = () => { kids.forEach((k) => k.kill()); process.exit(); };
kids.forEach((k) => k.on('exit', stop));
process.on('SIGINT', stop); process.on('SIGTERM', stop);
