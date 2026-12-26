// "JotDrop on your other devices" in Joplin (src/cloudInbox.ts): the card about the Android app and the list in the cloud
// window leave out what the account already has, by the `app` the cloud's /devices names. Runs the real plugin code against
// the small Joplin in memory (scripts/fake-joplin-api) and a fake server.
import assert from 'node:assert/strict';
import { after, before, beforeEach, mock, test } from 'node:test';
import { build } from 'esbuild';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bytesToBase64 } from '../src/cloud-shared/crypto.mjs';

const root = new URL('..', import.meta.url);
const CREDENTIALS = { url: 'http://127.0.0.1:9', vaultId: '11111111-1111-4111-8111-111111111111', deviceId: '22222222-2222-4222-8222-222222222222', token: bytesToBase64(new Uint8Array(32).fill(7)), vaultKey: bytesToBase64(new Uint8Array(32).fill(9)) };
const HOUR = 60 * 60 * 1000;
let plugin, state, dir, devices, asked, redrawn, shown, buttons, opened, answers, now = 1_800_000_000_000;

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'jd-other-devices-test-'));
  const fake = join(dir, 'fake');
  mkdirSync(fake);
  const api = (name) => fileURLToPath(new URL(`scripts/fake-joplin-api/${name}`, root)).replace(/\\/g, '/');
  writeFileSync(join(fake, 'index.js'), `import joplin from '${api('index.js')}';
import * as fs from 'node:fs/promises';
const bridge = globalThis.__bridge;
joplin.views.dialogs = { create: async () => 'dialog', setHtml: async (_id, html) => { bridge.shown.push(html); }, setButtons: async (_id, list) => { bridge.buttons.push(list.map((button) => button.id)); }, open: async () => ({ id: bridge.answers.shift() || 'cancel', formData: {} }) };
joplin.commands = { execute: async (...args) => { bridge.opened.push(args); } };
joplin.plugins = { dataDir: async () => bridge.dir };
joplin.require = () => ({ readFile: fs.readFile, writeFile: fs.writeFile, move: (from, to) => fs.rename(from, to) });
export default joplin;`);
  writeFileSync(join(fake, 'types.js'), `export * from '${api('types.js')}';\nexport const ToastType = { Info: 'info', Success: 'success', Error: 'error' };`);
  globalThis.__bridge = { shown: shown = [], buttons: buttons = [], opened: opened = [], answers: answers = [], dir };
  const out = join(dir, 'plugin.mjs');
  await build({ stdin: { contents: "export * from './src/cloudInbox.ts';", resolveDir: fileURLToPath(root) }, outfile: out, bundle: true, format: 'esm', platform: 'node', target: 'es2022', logLevel: 'error', alias: { api: fake } });
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now });
  plugin = await import(pathToFileURL(out).href);
  state = globalThis.__joplin;
  globalThis.fetch = async (url) => {
    const path = new URL(String(url)).pathname, reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
    if (path.endsWith('/devices')) { asked++; return devices ? reply({ devices }) : reply({ error: 'busy' }, 500); }
    return reply({ changes: [], cursor: 0, hasMore: false, links: [] });
  };
  plugin.startCloud(async () => 'inbox', async () => { redrawn++; });
});

beforeEach(() => {
  shown.length = buttons.length = opened.length = answers.length = 0;
  asked = redrawn = 0;
  state.settings.phoneCardClosed = false;
});
after(() => mock.timers.reset());

// Real file writes are part of a check, so wait on the real clock as well.
const settle = async () => { for (const start = performance.now(); performance.now() - start < 60;) await new Promise((resolve) => setImmediate(resolve)); };
const wait = async (ms) => { mock.timers.tick(ms); await settle(); };
const list = () => plugin.openCloud(async () => {});

test('without an account nobody can know: the card shows until it is closed, and the window names every place', async () => {
  state.settings.cloudCredentials = '';
  assert.equal(await plugin.phoneCard(), true);
  answers.push('android', 'cancel');
  await list();
  assert.deepEqual(opened, [['openItem', plugin.ANDROID_APP]]);
  assert.equal(shown.length, 2, 'the window comes back after the button, for the code');
  assert.deepEqual(buttons[0], ['ok', 'android', 'cancel']);
  for (const words of ['Android-telefoon', 'app.jotdrop.net in je browser', 'In Obsidian', 'Web Clipper', 'Free synchroniseert 2 apparaten', 'blijven in Joplin']) assert.ok(shown[0].includes(words), words);
  assert.match(shown[0], /<details style/, 'closed at first: with the list open, the buttons fall outside a low Joplin window');
  state.settings.phoneCardClosed = true;
  assert.equal(await plugin.phoneCard(), false);
});

test('connected: no card before the cloud has answered, none when it does not, and one without the Android app', async () => {
  state.settings.cloudCredentials = JSON.stringify(CREDENTIALS);
  assert.equal(await plugin.phoneCard(), false, 'not known yet');
  devices = null;
  await wait(2000); for (const start = performance.now(); !asked && performance.now() - start < 3000;) await settle();
  assert.equal(asked, 1);
  assert.equal(await plugin.phoneCard(), false, 'the cloud did not say');
  devices = [{ id: 'a', app: 'joplin', revoked: false }, { id: 'b', app: 'web', revoked: true }, { id: 'c', app: null, revoked: false }];
  await wait(HOUR);
  assert.equal(await plugin.phoneCard(), true);
  assert.equal(redrawn, 1, 'the board hears it once');
  const before = asked;
  for (let i = 0; i < 20; i++) await wait(30_000);
  assert.equal(asked, before, 'not with every check of 30 seconds');
  answers.push('close');
  await list();
  assert.ok(!shown[0].includes('app.jotdrop.net in je browser'), 'a signed-out browser counts: that person knows the web app');
  assert.ok(shown[0].includes('Android-telefoon') && shown[0].includes('In Obsidian'));
  assert.deepEqual(buttons[0], ['check', 'disconnect', 'android', 'close']);
});

test('the Android app on the account: the card goes and stays away, also after disconnecting', async () => {
  devices = ['joplin', 'web', 'android', 'obsidian', 'clipper'].map((app, id) => ({ id, app, revoked: app === 'android' }));
  await wait(HOUR);
  assert.equal(await plugin.phoneCard(), false);
  assert.equal(state.settings.phoneCardClosed, true);
  answers.push('close');
  await list();
  assert.ok(!shown[0].includes('JotDrop op je andere apparaten'), 'nothing left to name: no list');
  assert.deepEqual(buttons[0], ['check', 'disconnect', 'close']);
  state.settings.cloudCredentials = '';
  assert.equal(await plugin.phoneCard(), false);
});
