import { existsSync, mkdirSync } from 'node:fs';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createApp } from './app.ts';
import { openDb, openHostedDb } from './db.ts';
import { clearOldDemos } from './seed.ts';

const local = async () => {
  const folder = process.env.DATA_DIR ?? '.data/db';
  mkdirSync(folder, { recursive: true });
  return openDb(folder);
};
// Render wipes its files whenever the site sleeps, so saving there would quietly lose everyone's clothes.
if (process.env.RENDER && !process.env.DATABASE_URL) {
  console.error('DATABASE_URL is missing. Add your Neon connection string under Environment in Render, then deploy again.');
  process.exit(1);
}
const db = process.env.DATABASE_URL ? await openHostedDb(process.env.DATABASE_URL) : await local();
await clearOldDemos(db);
setInterval(() => void clearOldDemos(db).catch(console.error), 3_600_000).unref();

const app = createApp(db, { secureCookies: process.env.SECURE_COOKIES === '1' });
if (existsSync('dist')) {
  app.use('*', serveStatic({ root: './dist' }));
  app.get('*', serveStatic({ path: './dist/index.html' }));
}
const port = Number(process.env.API_PORT ?? process.env.PORT ?? 8787);
const server = serve({ fetch: app.fetch, port, hostname: process.env.HOST ?? '127.0.0.1' }, () => console.log(`StyleSwap is on http://localhost:${port}`));
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => { server.close(); void db.close().then(() => process.exit(0)); });
