import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, join, sep } from 'node:path';
import { chromium } from 'playwright-core';

const root = resolve(new URL('..', import.meta.url).pathname.replace(/^\/(?=[A-Za-z]:)/, ''));
const types = { '.js': 'text/javascript', '.html': 'text/html', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = createServer(async (request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const path = resolve(join(root, pathname === '/' ? 'index.html' : pathname.slice(1)));
  if (!path.startsWith(root + sep)) { response.writeHead(403).end(); return; }
  try {
    const body = await readFile(path);
    const extension = path.slice(path.lastIndexOf('.'));
    response.writeHead(200, { 'Content-Type': types[extension] || 'application/octet-stream' }).end(body);
  } catch { response.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge', headless: true } : { headless: true });
try {
  const context = await browser.newContext({ serviceWorkers: 'allow' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
  const url = `http://127.0.0.1:${server.address().port}/`;
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(async () => {
    if (!('serviceWorker' in navigator)) return false;
    await navigator.serviceWorker.ready;
    return !!(await caches.match('./vue-islands.js'));
  });
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { S.data = Demo.getData(); signIn('Fe Anne'); S.view = 'overview'; render(); });
  assert.equal(await page.locator('#overviewTeam .tm').count(), 3);
  await page.evaluate(() => { S.view = 'more'; S.more = 'links'; render(); });
  assert.equal(await page.locator('#linksScreen .section .lnk').count(), 3);
  await page.evaluate(() => { S.view = 'more'; S.more = 'defense'; render(); });
  assert.ok(await page.locator('#defenseScreen .drow').count() > 0);
  await page.evaluate(() => { S.view = 'more'; S.more = 'sources'; render(); });
  assert.ok(await page.locator('#sourcesScreen .sc').count() > 0);
  await page.evaluate(() => { S.view = 'more'; S.more = 'consults'; render(); });
  assert.ok(await page.locator('#consultationsScreen .sc').count() > 0);
  await page.evaluate(() => { S.view = 'more'; S.more = 'training'; render(); });
  assert.ok(await page.locator('#trainingScreen .sc').count() > 0);
  await page.evaluate(() => { S.view = 'revisions'; S.panelTab = 'ng'; render(); });
  assert.ok(await page.locator('#ngChecklist .drow').count() > 0);
  await page.evaluate(() => { S.panelTab = 'rev'; S.revStatus = 'All'; render(); });
  assert.ok(await page.locator('#revisionList .ritem').count() > 0);
  await page.evaluate(() => { S.view = 'tasks'; render(); });
  assert.equal(await page.locator('#tasksHeader #q').count(), 1);
  assert.deepEqual(errors, []);
  console.log('Vue offline smoke passed: cached app reloads and all Vue views render');
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
