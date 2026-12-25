import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

test('mobile editor starts with settings ready and recovers from transient board lookup failures', async () => {
  const calls = [];
  const settings = new Map([['boardNoteId', 'board-note'], ['showMobilePanel', true], ['openAtStartup', false]]);
  let editorCallbacks;
  let editorMessage;
  let start;
  let failFirstFolderRead;
  let folderReads = 0;
  let selectedNoteAvailable = true;
  let selectedNoteId = 'synced-board';
  let boardNoteMode = 'board';
  const firstFolderRead = new Promise((_resolve, reject) => { failFirstFolderRead = reject; });
  const emptyPage = { items: [], has_more: false };
  globalThis.__jotdropRecoveryTestApi = {
    versionInfo: async () => ({ platform: 'mobile' }),
    plugins: { register: (plugin) => { start = plugin.onStart; } },
    data: { get: async (path) => {
      if (path[0] === 'folders') return folderReads++ === 0 ? firstFolderRead : emptyPage;
      if (path[0] === 'tags' || path[0] === 'search') return emptyPage;
      if (path[0] === 'notes' && !path[1]) return emptyPage;
      if (path[0] === 'notes') {
        if (boardNoteMode === 'throw') throw new Error('Temporary board note lookup error');
        if (boardNoteMode === 'not-found') {
          const error = new Error('Missing note');
          error.httpCode = 404;
          throw error;
        }
        if (boardNoteMode === 'not-found-message') throw new Error('Not Found');
        if (boardNoteMode === 'not-found-string') throw 'Error: Not Found (Calling api.joplin.data.get) (Calling api.joplin.data.get)';
        return { id: path[1], body: boardNoteMode === 'board' ? '```jotdrop-board\nversion: 1\n```' : '', deleted_time: 0, parent_id: 'folder1' };
      }
      throw new Error(`Unexpected data request: ${path.join('/')}`);
    } },
    settings: {
      registerSection: async () => {},
      registerSettings: async (items) => { for (const [key, item] of Object.entries(items)) if (!settings.has(key)) settings.set(key, item.value); },
      value: async (key) => {
        if (!settings.has(key)) throw new Error(`Unregistered setting: ${key}`);
        return settings.get(key);
      },
      setValue: async (key, value) => { settings.set(key, value); },
      globalValue: async () => 'en',
      onChange: async () => {},
    },
    views: {
      editors: {
        register: async (_id, callbacks) => {
          calls.push('editor');
          editorCallbacks = callbacks;
          for (const key of ['initialNotebookId', 'initialTagId', 'editedToTop']) {
            assert.ok(settings.has(key), `${key} must be registered before the editor`);
          }
          await callbacks.onSetup('board-view');
          const initialLoad = await editorMessage({ type: 'load' });
          assert.ok(!initialLoad.error, initialLoad.error);
        },
        setHtml: async () => {}, addScript: async () => {},
        onMessage: async (_view, callback) => { editorMessage = callback; },
        onUpdate: async () => {}, isVisible: async () => false,
      },
      toolbarButtons: { create: async () => {} },
      panels: {
        create: async () => { calls.push('launcher'); return 'panel'; },
        setHtml: async () => {}, addScript: async () => {}, onMessage: async () => {},
      },
    },
    commands: { register: async () => {} },
    contentScripts: { onMessage: async () => {}, register: async () => {} },
    workspace: {
      onSyncComplete: async () => {},
      selectedNote: async () => selectedNoteAvailable ? { id: selectedNoteId, body: '```jotdrop-board\nversion: 1\n```' } : null,
    },
  };

  const out = join(mkdtempSync(join(tmpdir(), 'jd-recovery-test-')), 'index.mjs');
  await build({
    entryPoints: [fileURLToPath(new URL('../src/index.ts', import.meta.url))],
    outfile: out, bundle: true, format: 'esm', platform: 'node', target: 'es2022', logLevel: 'error',
    plugins: [{ name: 'fake-api', setup(bundler) {
      bundler.onResolve({ filter: /^api(?:\/types)?$/ }, (args) => ({ path: args.path, namespace: 'fake-api' }));
      bundler.onLoad({ filter: /^api$/, namespace: 'fake-api' }, () => ({ contents: 'export default globalThis.__jotdropRecoveryTestApi' }));
      bundler.onLoad({ filter: /^api\/types$/, namespace: 'fake-api' }, () => ({ contents: 'export const MenuItemLocation = {}; export const ModelType = {}; export const SettingItemType = { String: 1, Bool: 2 }; export const ToolbarButtonLocation = {}; export const ToastType = {}; export const ContentScriptType = {};' }));
    } }],
  });
  await import(pathToFileURL(out).href);

  const originalSetInterval = globalThis.setInterval;
  const originalWarn = console.warn;
  globalThis.setInterval = () => 0;
  console.warn = () => {};
  try {
    const starting = start();
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(calls, [], 'settings must be registered before editor setup');

    failFirstFolderRead(new Error('Temporary folder list error'));
    await starting;
    assert.deepEqual(calls, ['editor', 'launcher']);
    assert.equal(settings.get('initialNotebookId'), '');
    assert.equal(settings.get('initialTagId'), '');
    assert.equal(await editorCallbacks.onActivationCheck({ noteId: 'board-note' }), true);

    boardNoteMode = 'throw';
    const failedLoad = await editorMessage({ type: 'load' });
    assert.ok(failedLoad.error, 'the board data can still fail to load');
    assert.equal(settings.get('boardNoteId'), 'board-note', 'an unverified cached board must not be forgotten');
    assert.equal(await editorCallbacks.onActivationCheck({ noteId: 'board-note' }), true);

    boardNoteMode = 'empty';
    selectedNoteId = 'empty-body-board';
    assert.equal(await editorCallbacks.onActivationCheck({ noteId: 'empty-body-board' }), true, 'workspace note is a fallback when the data API returns an empty body');
    boardNoteMode = 'throw';
    selectedNoteId = 'synced-board';
    assert.equal(await editorCallbacks.onActivationCheck({ noteId: 'synced-board' }), true, 'workspace note is a fallback when the data API fails');
    selectedNoteAvailable = false;
    assert.equal(await editorCallbacks.onActivationCheck({ noteId: 'synced-board' }), true, 'a successful body check is cached');
    assert.equal(await editorCallbacks.onActivationCheck({ noteId: 'ordinary-note' }), false);

    settings.set('boardNoteId', '');
    boardNoteMode = 'empty';
    await editorMessage({ type: 'load' });
    assert.equal(await editorCallbacks.onActivationCheck({ noteId: 'synced-board' }), true, 'an empty body and empty search do not erase the in-memory ID');
    boardNoteMode = 'board';
    await editorMessage({ type: 'load' });
    assert.equal(settings.get('boardNoteId'), 'synced-board', 'a verified in-memory ID is saved for the next startup');

    for (const mode of ['not-found', 'not-found-message', 'not-found-string']) {
      settings.set('boardNoteId', 'synced-board');
      boardNoteMode = mode;
      await editorMessage({ type: 'load' });
      assert.equal(settings.get('boardNoteId'), '', `${mode}: a missing board note is forgotten so a new board can be created`);
    }

    // The note in "Take a note" that is not saved yet waits here for the next board, until it is a note.
    boardNoteMode = 'board';
    const waiting = async () => (await editorMessage({ type: 'load', draft: true })).draft;
    assert.equal(await waiting(), null);
    const files = [{ id: '1', name: 'Offer.pdf' }];
    await editorMessage({ type: 'draft', draft: { title: 'Shop', body: 'mil', files, changes: [] } });
    await editorMessage({ type: 'draft', draft: { title: 'Shop', body: 'milk' } });
    assert.deepEqual(await waiting(), { title: 'Shop', body: 'milk', files, changes: [] }, 'a key sends the text only; the files stay');
    assert.equal((await editorMessage({ type: 'load' })).draft, null, 'a board that is already there does not get it again');
    assert.ok((await editorMessage({ type: 'create', title: 'Shop', body: 'milk', folderId: 'folder1' })).error, 'this note cannot be saved');
    assert.equal((await waiting()).body, 'milk', 'a note that was not saved is still waiting');
    globalThis.__jotdropRecoveryTestApi.data.post = async () => ({ id: 'made' });
    await editorMessage({ type: 'create', title: 'Shop', body: 'other', folderId: 'folder1' });
    assert.equal((await waiting()).body, 'milk', 'a note from another window leaves it');
    await editorMessage({ type: 'create', title: 'Shop', body: 'milk', folderId: 'folder1' });
    assert.equal(await waiting(), null, 'a saved note does not come back in the box');
  } finally {
    globalThis.setInterval = originalSetInterval;
    console.warn = originalWarn;
    delete globalThis.__jotdropRecoveryTestApi;
  }
});
