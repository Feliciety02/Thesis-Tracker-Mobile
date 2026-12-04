import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const folder = mkdtempSync(join(tmpdir(), 'tracker-touch-smoke-'));
const errors = [];

try {
  writeFileSync(join(folder, 'index.html'), readFileSync(join(root, 'index.html')));
  writeFileSync(join(folder, 'vue-islands.js'), readFileSync(join(root, 'vue-islands.js')));
  writeFileSync(join(folder, 'config.js'), "window.TRACKER_API_URL = '';\n");
  const options = process.platform === 'win32' && (
    existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe') ||
    existsSync('C:/Program Files/Microsoft/Edge/Application/msedge.exe')
  ) ? { channel: 'msedge' } : {};
  const browser = await chromium.launch({ ...options, headless: true });
  try {
    const context = await browser.newContext({
      viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36',
      serviceWorkers: 'block',
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.stack || error.message));
    await page.route('https://fonts.googleapis.com/**', route => route.abort());
    await page.goto(pathToFileURL(join(folder, 'index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      document.getElementById('install').hidden = true;
      S.data = Demo.getData(); signIn('Fe Anne'); S.view = 'supplies'; render();
    });
    await page.evaluate(() => { S.view = 'overview'; render(); });
    assert.equal(await page.locator('#overviewTeam .tm').count(), 3);
    assert.equal(await page.locator('#overviewMilestones .ms').count(), 4);
    await page.locator('details[data-fold="team"] summary').tap();
    await page.locator('#overviewTeam .tm').first().tap();
    assert.equal(await page.evaluate(() => S.view), 'tasks');
    await page.evaluate(() => { S.view = 'more'; S.more = 'links'; render(); });
    assert.equal(await page.locator('#linksScreen .section .lnk').count(), 3);
    assert.ok(await page.locator('#linksScreen .links').first().locator('.lnk').count() >= 1);
    await page.evaluate(() => { S.view = 'more'; S.more = 'defense'; render(); });
    await page.locator('#defenseScreen [data-action="addRec"]').tap();
    await page.locator('#defenseScreen form.recform [name="item"]').fill('Touch smoke defense item');
    await page.locator('#defenseScreen form.recform button[type="submit"]').tap();
    await page.waitForFunction(() => S.data.records.defense.some(item => item.item === 'Touch smoke defense item'));
    const defenseRow = page.locator('#defenseScreen .drow').filter({ hasText: 'Touch smoke defense item' });
    await defenseRow.locator('[data-action="toggleCard"]').tap();
    await defenseRow.locator('[data-field="notes"]').fill('Unfinished defense notes');
    await page.evaluate(() => render());
    assert.equal(await defenseRow.locator('[data-field="notes"]').inputValue(), 'Unfinished defense notes');
    await defenseRow.locator('[data-field="item"]').fill('Touch smoke defense edited');
    await defenseRow.locator('[data-field="item"]').blur();
    await page.waitForFunction(() => S.data.records.defense.some(item => item.item === 'Touch smoke defense edited'));
    await page.locator('#defenseScreen .drow').filter({ hasText: 'Touch smoke defense edited' }).locator('[data-field="done"]').check();
    await page.waitForFunction(() => S.data.records.defense.some(item => item.item === 'Touch smoke defense edited' && item.done));
    await page.evaluate(() => { S.view = 'more'; S.more = 'training'; render(); });
    await page.locator('#trainingScreen [data-action="addRec"]').tap();
    await page.locator('#trainingScreen form.recform [name="model"]').fill('Touch Smoke Model');
    await page.locator('#trainingScreen form.recform [name="run"]').fill('Touch smoke run');
    await page.locator('#trainingScreen form.recform [name="f1"]').fill('80');
    await page.locator('#trainingScreen form.recform button[type="submit"]').tap();
    await page.waitForFunction(() => S.data.records.training.some(item => item.model === 'Touch Smoke Model'));
    assert.ok((await page.locator('#trainingScreen .bestcards').innerText()).includes('Touch Smoke Model'));
    const trainingCard = page.locator('#trainingScreen .sc').filter({ hasText: 'Touch Smoke Model' });
    await trainingCard.locator('[data-action="toggleCard"]').tap();
    await trainingCard.locator('[data-field="f1"]').fill('82');
    await trainingCard.locator('[data-field="f1"]').blur();
    await page.waitForFunction(() => S.data.records.training.some(item => item.model === 'Touch Smoke Model' && +item.f1 === 82));
    await page.evaluate(() => { S.view = 'supplies'; render(); });

    await page.locator('[data-action="fabAdd"][data-v="exp"]').tap();
    await page.locator('#addSupply [name="item"]').fill('Touch smoke expense');
    await page.locator('#addSupply [name="category"]').tap();
    assert.equal(await page.locator('#addSupply [name="item"]').inputValue(), 'Touch smoke expense');
    await page.locator('#addSupply [name="category"]').selectOption({ label: 'Printing' });
    await page.locator('#addSupply [name="cost"]').tap();
    await page.locator('#addSupply [name="cost"]').fill('25');
    await page.locator('#addSupply button[type="submit"]').tap();
    await page.waitForFunction(() => S.data.supplies.some(item => item.item === 'Touch smoke expense'));
    assert.equal(await page.evaluate(() => S.addExpOpen), false);

    await page.locator('.exlist .exc').filter({ hasText: 'Touch smoke expense' }).locator('[data-action="toggleCard"]').last().tap();
    const edit = page.locator('.exlist [data-expense-edit]');
    await edit.locator('[data-field="item"]').tap();
    await edit.locator('[data-field="item"]').fill('Touch smoke expense edited');
    await edit.locator('[data-field="category"]').tap();
    assert.equal(await edit.locator('[data-field="item"]').inputValue(), 'Touch smoke expense edited');
    await edit.locator('[data-action="saveExpense"]').tap();
    await page.waitForFunction(() => S.data.supplies.some(item => item.item === 'Touch smoke expense edited'));

    await page.evaluate(() => { S.view = 'tasks'; S.addTaskOpen = true; render(); });
    await page.locator('#addForm [name="task"]').fill('Touch smoke task');
    await page.locator('#addForm [name="tab"]').tap();
    assert.equal(await page.locator('#addForm [name="task"]').inputValue(), 'Touch smoke task');
    await page.locator('#addForm [name="category"]').tap();
    await page.locator('#addForm button[type="submit"]').tap();
    await page.waitForFunction(() => S.data.members.some(member => member.tasks.some(task => task.task === 'Touch smoke task')));
    assert.equal(await page.evaluate(() => S.addTaskOpen), false);

    const status = page.locator('#taskList select.status').first();
    await status.tap();
    await status.selectOption('In Progress');
    assert.equal(await page.locator('#taskList select.status').first().inputValue(), 'In Progress');
    await page.locator('#tasksHeader [data-action="member"][data-v="All"]').tap();
    await page.locator('#tasksHeader #q').fill('Touch smoke task');
    assert.equal(await page.locator('#taskList .task').count(), 1);
    await page.locator('#tasksHeader #qClear').tap();
    assert.equal(await page.locator('#tasksHeader #q').inputValue(), '');
    assert.ok(await page.locator('#taskList .task').count() > 1);

    await page.evaluate(() => { S.view = 'more'; S.more = 'sources'; render(); });
    await page.locator('[data-action="addRec"][data-v="sources"]').tap();
    await page.locator('form.recform[data-kind="sources"] [name="name"]').fill('Touch smoke source');
    await page.locator('form.recform[data-kind="sources"] [name="type"]').tap();
    assert.equal(await page.locator('form.recform[data-kind="sources"] [name="name"]').inputValue(), 'Touch smoke source');
    await page.locator('form.recform[data-kind="sources"] button[type="submit"]').tap();
    await page.waitForFunction(() => S.data.records.sources.some(source => source.name === 'Touch smoke source'));
    const sourceCard = page.locator('#sourcesScreen .sc').filter({ hasText: 'Touch smoke source' });
    await sourceCard.locator('[data-action="toggleCard"]').tap();
    await sourceCard.locator('[data-field="notes"]').fill('Unfinished source notes');
    await page.evaluate(() => render());
    assert.equal(await sourceCard.locator('[data-field="notes"]').inputValue(), 'Unfinished source notes');
    await sourceCard.locator('[data-field="cordana"]').fill('12');
    await sourceCard.locator('[data-field="cordana"]').blur();
    await page.waitForFunction(() => S.data.records.sources.some(source => source.name === 'Touch smoke source' && +source.cordana === 12));
    assert.ok((await page.locator('#sourcesScreen .srctable').innerText()).includes('12'));
    await sourceCard.locator('[data-field="cordana"]').fill('0');
    await sourceCard.locator('[data-field="cordana"]').blur();
    await page.waitForFunction(() => S.data.records.sources.some(source => source.name === 'Touch smoke source' && source.cordana === 0));
    assert.equal(await sourceCard.locator('[data-field="cordana"]').inputValue(), '0');

    await page.evaluate(() => { S.view = 'more'; S.more = 'consults'; render(); });
    await page.locator('#consultationsScreen [data-action="addRec"]').tap();
    await page.locator('#consultationsScreen form.recform [name="topic"]').fill('Touch smoke consultation');
    await page.locator('#consultationsScreen form.recform [name="feedback"]').fill('Review chapter 3');
    await page.locator('#consultationsScreen form.recform button[type="submit"]').tap();
    await page.waitForFunction(() => S.data.records.consults.some(item => item.topic === 'Touch smoke consultation'));
    const consultation = page.locator('#consultationsScreen .sc').filter({ hasText: 'Touch smoke consultation' });
    await consultation.locator('[data-action="recSet"]').tap();
    await page.waitForFunction(() => S.data.records.consults.some(item => item.topic === 'Touch smoke consultation' && item.status === 'Done'));
    await consultation.locator('[data-field="signed"]').check();
    await page.waitForFunction(() => S.data.records.consults.some(item => item.topic === 'Touch smoke consultation' && item.signed));

    await page.evaluate(() => { S.view = 'revisions'; S.panelTab = 'rev'; S.revStatus = 'All'; render(); });
    assert.ok(await page.locator('#revisionList .ritem').count() > 0);
    const firstRevision = page.locator('#revisionList .ritem.NC').first();
    const revisionRow = +(await firstRevision.locator('[data-action="rev"]').first().getAttribute('data-row'));
    await firstRevision.locator('[data-action="rev"][data-v="C"]').tap();
    await page.waitForFunction(row => S.data.revisions.some(item => item.row === row && item.status === 'C'), revisionRow);
    const compliedRevision = page.locator('#revisionList .ritem').filter({ has: page.locator(`[data-action="rev"][data-row="${revisionRow}"]`) });
    await compliedRevision.locator('[data-field="page"]').fill('12');
    await compliedRevision.locator('[data-field="page"]').blur();
    await page.waitForFunction(row => S.data.revisions.some(item => item.row === row && item.page === '12'), revisionRow);
    await compliedRevision.locator('[data-field="signed"]').check();
    await page.waitForFunction(row => S.data.revisions.some(item => item.row === row && item.signed), revisionRow);
    await page.locator('#revisionList [data-action="revSelecting"]').first().tap();
    await compliedRevision.locator('.pick').check();
    assert.equal(await page.locator('#revisionList .bulk b').innerText(), '1 selected');
    await page.locator('#revisionList [data-action="revBulk"][data-v="NC"]').tap();
    await page.waitForFunction(row => S.data.revisions.some(item => item.row === row && item.status === 'NC'), revisionRow);
    await page.locator('#panelScreen [data-action="panelTab"][data-v="ng"]').tap();
    await page.evaluate(() => { S.ngFilter = 'All'; render(); });
    assert.ok(await page.locator('#ngChecklist .drow').count() > 0);
    const ngRow = page.locator('#ngChecklist .drow').first();
    await ngRow.locator('[data-action="toggleCard"]').tap();
    await ngRow.locator('[data-field="notes"]').fill('Unfinished NG note');
    await page.evaluate(() => render());
    assert.equal(await ngRow.locator('[data-field="notes"]').inputValue(), 'Unfinished NG note');
    await ngRow.locator('[data-field="done"]').check();
    await page.waitForFunction(() => S.data.records.ng.some(item => item.done));
    await page.locator('#ngChecklist [data-action="ngFilter"][data-v="Todo"]').tap();
    assert.ok(await page.locator('#ngChecklist .drow').count() < (await page.evaluate(() => S.data.records.ng.length)));

    await page.evaluate(() => {
      const yesterday = addDays(localDay(), -1);
      S.data.samples = ['FA-900', 'RJ-900', 'CP-900'].map(id => ({ id, row: 0, date: yesterday,
        site: 'Test farm', by: ownerOf(id), angles: [1, 2, 3, 4, 5], bagged: true,
        submitted: '', validated: '', notes: '' }));
      S.sampleFilter = null; S.view = 'samples'; render();
    });
    assert.equal(await page.locator('.sample-new[data-action="newSample"]').count(), 1);
    assert.equal(await page.locator('#fab button').count(), 0, 'sample actions do not cover hand-over controls');
    assert.equal(await page.locator('[data-change="smpWho"]').inputValue(), 'All');
    assert.equal(await page.locator('.smp').count(), 3);
    assert.equal(await page.getByText('Before the farm').count(), 0);
    assert.equal(await page.locator('[data-action="smpSent"]').count(), 0);
    const yesterday = await page.evaluate(() => addDays(localDay(), -1));
    await page.locator('[data-change="collectionPlan"]').fill(yesterday);
    await page.waitForFunction(() => collectionPlanDate() === addDays(localDay(), -1) && rcpcSubmissionTask().due === localDay());
    page.on('dialog', dialog => dialog.accept());
    await page.locator('[data-change="rcpcDone"]').tap();
    await page.waitForFunction(() => S.data.samples.every(sample => sample.submitted && stageOf(sample) === 'waiting'));
    await page.waitForFunction(() => collectionPlanDate() === '');
    assert.equal(await page.locator('[data-change="collectionPlan"]').inputValue(), '');

    await page.evaluate(() => {
      S.data.samples.forEach(sample => { sample.submitted = ''; });
      const task = rcpcSubmissionTask(); task.status = 'Not Started'; task.completed = '';
      S.view = 'samples'; render();
    });
    await page.locator('[data-change="collectionPlan"]').fill(yesterday);
    await page.waitForFunction(() => collectionPlanDate() === addDays(localDay(), -1));
    await page.evaluate(() => { S.view = 'tasks'; S.member = 'Fe Anne'; S.status = 'All'; render(); });
    const handoverTask = page.locator('#taskList .task').filter({ hasText: 'Submit fresh, labeled samples to DA RCPC Davao' });
    await handoverTask.locator('select.status').selectOption('Done');
    await page.waitForFunction(() => S.data.samples.every(sample => sample.submitted && stageOf(sample) === 'waiting'));
    await page.waitForFunction(() => collectionPlanDate() === '');
    await page.evaluate(() => {
      S.data.samples.push({ id: 'FA-901', row: 0, date: localDay(), site: 'Test farm', by: 'Fe Anne',
        angles: [1], bagged: false, submitted: '', validated: '', notes: '' });
      S.view = 'samples'; render();
    });
    await page.locator('[data-change="collectionPlan"]').fill(await page.evaluate(() => localDay()));
    await page.waitForFunction(() => {
      const task = rcpcSubmissionTask();
      return task.due === addDays(localDay(), 1) && task.status === 'Not Started';
    });
    assert.equal(await page.locator('[data-change="rcpcDone"]').count(), 0, 'today’s collection cannot be submitted early');
    await page.evaluate(() => {
      const task = rcpcSubmissionTask();
      task.status = 'Done'; task.due = localDay(); // older deployed server can return stale task state
      S.view = 'tasks'; S.member = 'Fe Anne'; S.status = 'All';
      render();
    });
    assert.equal(await page.locator('#taskList .task').filter({ hasText: 'Submit fresh, labeled samples to DA RCPC Davao' }).locator('select.status').inputValue(), 'Not Started');
    assert.equal(await page.locator('#taskList .task').filter({ hasText: 'Submit fresh, labeled samples to DA RCPC Davao' }).locator('[data-field="due"]').inputValue(), await page.evaluate(() => addDays(localDay(), 1)));

    await page.evaluate(() => {
      const captured = addDays(localDay(), -2);
      S.data.samples = ['RJ-900', 'CP-900'].map(id => ({ id, row: 0, date: captured,
        site: 'Test farm', by: ownerOf(id), angles: [1, 2, 3, 4, 5], bagged: true,
        submitted: '', validated: '', notes: '' }));
      S.view = 'overview'; render();
    });
    await page.locator('[data-action="showCheckDates"]').tap();
    assert.equal(await page.evaluate(() => S.view), 'samples');
    assert.equal(await page.locator('[data-action="smpStage"][data-v="unrecorded"]').getAttribute('aria-selected'), 'true');
    assert.equal(await page.locator('[data-action="cam"][data-id="RJ-900"]').count(), 0);
    assert.equal(await page.locator('[data-action="camAngle"][data-id="RJ-900"]').count(), 0);
    assert.equal(await page.locator('[data-action="smpStage"][data-v="unrecorded"]').count(), 1);
    assert.equal(await page.locator('[data-action="smpStage"][data-v="invalid"]').count(), 0);
    await page.locator('[data-action="openSheet"]').tap();
    await page.locator('[data-change="sheetDate"]').fill(await page.evaluate(() => addDays(localDay(), -1)));
    assert.equal(await page.locator('[data-change="sheetSel"]:checked').count(), 2);
    await page.locator('[data-action="sheetSubmit"]').tap();
    await page.waitForFunction(() => S.data.samples.every(sample => sample.submitted && stageOf(sample) === 'waiting'));

    await page.evaluate(() => {
      S.queued = { 'RJ-900_01': { id: 'RJ-900', angle: 1 } };
      S.waiting = { 'RJ-900_01': Date.now() };
      S.uploading = { 'RJ-900_01': Date.now() };
      updateSyncChip();
    });
    assert.match(await page.locator('#syncChip').innerText(), /1/);

    await page.evaluate(() => {
      const at = Date.now() - 3 * 60 * 60 * 1000;
      S.queued = { 'FA-900_01': { id: 'FA-900', angle: 1, at, owner: S.user } };
      S.nativeJobsLoaded = true;
      S.waiting = {};
      S.uploading = {};
      S.uploadErrors = { 'FA-900_01': 'Value <!doctype of type java.lang.String cannot be converted to JSONObject' };
      S.data.samples[0].images = [{ angle: 1, url: 'https://drive.google.com/file/test' }];
      nativeSessionReady = Promise.resolve(true);
      window.nativeStatus = { pending: [{ key: 'FA-900_01', at, owner: S.user,
        error: 'Value <!doctype of type java.lang.String cannot be converted to JSONObject' }], completed: [] };
      window.ThesisBackgroundUpload = {
        available: true,
        status: async () => window.nativeStatus,
        retry: async () => { window.retryRequested = true; },
      };
    });
    await page.evaluate(() => syncNativePhotos());
    await page.evaluate(() => render());
    assert.equal(await page.locator('.upload-stat').first().locator('b').innerText(), '1');
    assert.ok(Number(await page.locator('.upload-stat').last().locator('b').innerText()) >= 1);
    assert.match(await page.locator('.upload-state').innerText(), /web page.*Automatic retry is scheduled/);
    assert.doesNotMatch(await page.locator('.smpsum').innerText(), /<!doctype|JSONObject/);
    assert.match(await page.locator('.upload-note').innerText(), /over 2 hours/);
    await page.evaluate(() => { Object.defineProperty(navigator, 'onLine', { configurable: true, value: false }); render(); });
    assert.equal(await page.getByRole('button', { name: 'Retry uploads' }).isEnabled(), true);
    await page.evaluate(() => { delete navigator.onLine; });
    await page.evaluate(() => {
      window.nativeStatus.active = { key: 'FA-900_01', at: window.nativeStatus.pending[0].at, owner: S.user };
      window.nativeStatus.pending.push({ key: 'FA-900_02', owner: S.user, at: Date.now() });
    });
    await page.evaluate(() => syncNativePhotos());
    await page.evaluate(() => render());
    assert.match(await page.locator('.upload-state').innerText(), /Uploading FA-900_01.jpg to Drive/);
    assert.match(await page.locator('.upload-state').innerText(), /\d+ waiting/);
    assert.ok(Number(await page.locator('.upload-stat').last().locator('b').innerText()) >= 2);
    assert.equal(await page.locator('.upload-track').count(), 1);
    assert.equal(await page.locator('.upload-stat').last().locator('.spin-i').count(), 1);
    await page.getByRole('button', { name: 'Retry uploads' }).tap();
    await page.waitForFunction(() => window.retryRequested && !S.retryingPhotos);

    assert.deepEqual(errors, []);
    console.log('Touch browser smoke passed: editors, hand-over backfill, and upload status and retry');
  } finally {
    await browser.close();
  }
} finally {
  const target = resolve(folder), base = resolve(tmpdir());
  if (target.startsWith(base + sep) && target.includes('tracker-touch-smoke-')) rmSync(target, { recursive: true, force: true });
}
