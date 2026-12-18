import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// The checklists in Joplin's own Markdown editor (src/editor/listEditor.mjs), as Joplin loads them: the content script
// gets CodeMirror from the app. The versions in package.json are those of Joplin 3.5, the oldest one the plugin runs in.
// What is drawn and dragged needs a page: test/list-editor-browser.py.
const root = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(import.meta.url);
const { EditorState, Facet, StateEffect, Transaction } = require('@codemirror/state');
const { EditorView } = require('@codemirror/view');
const { history, redo, undo } = require('@codemirror/commands');

const { outputFiles: [script] } = await build({
  entryPoints: [join(root, 'src/editor/listEditor.mjs')], bundle: true, format: 'cjs', external: ['@codemirror/*'], write: false,
  plugins: [{ name: 'shared-core', setup(to) { to.onResolve({ filter: /^\/shared\// }, (args) => ({ path: join(root, 'src/cloud-shared', args.path.slice('/shared/'.length)) })); } }],
});
const loaded = { exports: {} };
new Function('module', 'exports', 'require', script.text)(loaded, loaded.exports, require);

const noteIdFacet = Facet.define({ combine: (values) => values[0] ?? '' });
const setNoteIdEffect = StateEffect.define();

/** Joplin's editor with `text` in it and the content script in it: { state, told, send(spec), run(command) }. */
async function joplin(text, given = {}) {
  const extensions = [], told = [];
  const open = () => EditorState.create({ doc: text, extensions: [history(), noteIdFacet.of('n1'), ...extensions] });
  const context = { postMessage: async (message) => {
    if (message.type === 'load') return { lists: true, moveChecked: true, boxes: true, folded: [], ...given };
    told.push(message);
    return null;
  } };
  await loaded.exports.default(context).plugin({
    cm6: {}, editor: { state: open() }, joplinExtensions: { noteIdFacet, setNoteIdEffect }, addExtension: (extension) => extensions.push(extension),
  });
  const editor = { state: open(), told, added: extensions.length };
  editor.send = (spec) => { editor.state = editor.state.update(spec).state; return editor.state.doc.toString(); };
  editor.run = (command) => { command({ state: editor.state, dispatch: (tr) => { editor.state = tr.state; } }); return editor.state.doc.toString(); };
  return editor;
}

/** What Joplin does for a tick on the box in the line with `word`: the three characters of the box, without a user event. */
function tick({ state }, word) {
  const text = state.doc.toString(), from = text.indexOf('[', text.lastIndexOf('\n', text.indexOf(word)) + 1);
  return { changes: { from, to: from + 3, insert: text[from + 1] === 'x' ? '[ ]' : '[x]' } };
}

/** The lines that are folded out of sight. */
function hidden({ state }) {
  const found = [];
  for (const set of state.facet(EditorView.decorations)) {
    if (typeof set !== 'function') set.between(0, state.doc.length, (from, to, value) => { if (value.spec.block && to > from) found.push(state.doc.sliceString(from, to)); });
  }
  return found;
}

const LIST = 'Groceries\n\n- [ ] milk\n- [ ] bread\n\t- [ ] rye\n- [ ] cheese\n- [x] tea\n- [x] jam';
const TICKED = 'Groceries\n\n- [ ] milk\n- [ ] cheese\n- [x] bread\n\t- [x] rye\n- [x] tea\n- [x] jam';

test('a tick takes the sub-items along and goes to the bottom, as one step for Undo', async () => {
  const editor = await joplin(LIST);
  editor.send({ changes: { from: 0, insert: 'My ' }, userEvent: 'input.type' });
  assert.equal(editor.send(tick(editor, 'bread')), `My ${TICKED}`);
  // Words typed right after it, in a line that moved, are a step of their own.
  editor.send({ changes: { from: editor.state.doc.toString().indexOf('cheese') + 6, insert: 's' }, userEvent: 'input.type' });
  assert.equal(editor.run(undo), `My ${TICKED}`);
  assert.equal(editor.run(undo), `My ${LIST}`);
  assert.equal(editor.run(redo), `My ${TICKED}`);
  assert.equal(editor.send(tick(editor, 'bread')), 'My Groceries\n\n- [ ] milk\n- [ ] cheese\n- [ ] bread\n\t- [ ] rye\n- [x] tea\n- [x] jam');
});

test('without "Move checked items to the bottom" a tick stays where it is', async () => {
  const editor = await joplin(LIST, { moveChecked: false });
  assert.equal(editor.send(tick(editor, 'bread')), LIST.replace('[ ] bread', '[x] bread').replace('[ ] rye', '[x] rye'));
});

test('the caret goes along with the text it is in', async () => {
  const editor = await joplin(LIST);
  editor.send({ selection: { anchor: LIST.indexOf('rye') } });
  editor.send(tick(editor, 'bread'));
  assert.equal(editor.state.selection.main.head, TICKED.indexOf('rye'));
});

test('only a tick on a task is a tick', async () => {
  // Typed or pasted by someone, not set by Joplin.
  const typed = await joplin(LIST);
  assert.equal(typed.send({ ...tick(typed, 'bread'), userEvent: 'input.type' }), LIST.replace('[ ] bread', '[x] bread'));
  // A box in code, and one further on in the words of a task.
  const code = '```\n- [ ] a\n\t- [ ] b\n```', inCode = await joplin(code);
  assert.equal(inCode.send(tick(inCode, '] a')), code.replace('[ ] a', '[x] a'));
  const words = '- [ ] a [ ] c\n\t- [ ] b', inWords = await joplin(words), at = words.indexOf('[ ] c');
  assert.equal(inWords.send({ changes: { from: at, to: at + 3, insert: '[x]' } }), words.replace('[ ] c', '[x] c'));
  // Two places at once: a sync or another plugin.
  const two = await joplin(LIST), milk = LIST.indexOf('[ ] milk'), bread = LIST.indexOf('[ ] bread');
  assert.equal(two.send({ changes: [{ from: milk, to: milk + 3, insert: '[x]' }, { from: bread, to: bread + 3, insert: '[x]' }] }), LIST.replace('[ ] milk', '[x] milk').replace('[ ] bread', '[x] bread'));
});

test('every note has its own fold, also the first time it opens', async () => {
  const editor = await joplin(LIST, { folded: ['n2'] });
  assert.deepEqual(hidden(editor), []);
  const open = (id, text) => editor.send({ changes: { from: 0, to: editor.state.doc.length, insert: text }, effects: setNoteIdEffect.of(id), annotations: Transaction.addToHistory.of(false) });
  open('n2', '- [ ] one\n- [x] two');
  assert.deepEqual(hidden(editor), ['- [x] two']);
  open('n1', LIST);
  assert.deepEqual(hidden(editor), []);
  assert.deepEqual(editor.told, []);
  assert.deepEqual(hidden(await joplin(LIST, { folded: ['n1'] })), ['- [x] tea\n- [x] jam']);
});

test('the header needs "Move checked items to the bottom" and boxes drawn by Joplin', async () => {
  for (const given of [{ moveChecked: false }, { boxes: false }]) assert.deepEqual(hidden(await joplin(LIST, { folded: ['n1'], ...given })), []);
});

test('a search hit among folded items opens them, and the plugin hears of it', async () => {
  const at = LIST.indexOf('jam'), opened = [{ type: 'fold', id: 'n1', folded: false }];
  for (const spec of [{ selection: { anchor: at, head: at + 3 } }, { selection: { anchor: at, head: at + 3 }, userEvent: 'select.search' }, { effects: EditorView.scrollIntoView(at) }]) {
    const editor = await joplin(LIST, { folded: ['n1'] });
    editor.send(spec);
    assert.deepEqual(hidden(editor), []);
    assert.deepEqual(editor.told, opened);
  }
  // A hit above them, and a selection someone makes themselves.
  const milk = LIST.indexOf('milk');
  for (const spec of [{ selection: { anchor: milk, head: milk + 4 } }, { effects: EditorView.scrollIntoView(milk) }, { selection: { anchor: 0, head: LIST.length }, userEvent: 'select' }, { selection: { anchor: at, head: at + 3 }, userEvent: 'select' }]) {
    const editor = await joplin(LIST, { folded: ['n1'] });
    editor.send(spec);
    assert.deepEqual(hidden(editor), ['- [x] tea\n- [x] jam']);
    assert.deepEqual(editor.told, []);
  }
});

test('a click right behind a box goes to the words, so the box stays a box', async () => {
  const text = '- [ ] milk\n\t- [x] rye\n- [ ] \n- [ ]\n```\n- [ ] code\n```';
  /** Where the caret ends up, as the text in front of it on its line; from `from` to the place right behind the box. */
  const put = async (line, { given, from, anchor, event = 'select.pointer' } = {}) => {
    const editor = await joplin(text, given), start = editor.state.doc.line(line).from, behind = start + editor.state.doc.line(line).text.indexOf(']') + 1;
    if (from) editor.send({ selection: from(start, behind) });
    editor.send({ selection: { anchor: anchor?.(behind) ?? behind, head: behind }, userEvent: event });
    const { main } = editor.state.selection;
    return main.empty ? editor.state.sliceDoc(editor.state.doc.lineAt(main.head).from, main.head) : editor.state.sliceDoc(main.from, main.to);
  };
  assert.deepEqual([await put(1), await put(2), await put(3), await put(4)], ['- [ ] ', '\t- [x] ', '- [ ] ', '- [ ]']);
  // Not with the arrow keys, which is how someone gets at the box itself, and not when they are in there already.
  assert.equal(await put(1, { event: 'select' }), '- [ ]');
  assert.equal(await put(1, { from: (start) => ({ anchor: start + 3 }) }), '- [ ]');
  assert.equal(await put(1, { from: (start, behind) => ({ anchor: behind }) }), '- [ ]');
  // In front of the dash, on another line, or with all of it selected, they are not.
  for (const from of [(start) => ({ anchor: start }), () => ({ anchor: 14 }), () => ({ anchor: 0, head: text.length }), (start, behind) => ({ anchor: text.length, head: behind })]) assert.equal(await put(1, { from }), '- [ ] ');
  // A selection, code, and Joplin without boxes.
  assert.equal(await put(1, { anchor: (behind) => behind + 3 }), ' mi');
  assert.equal(await put(6), '- [ ]');
  assert.equal(await put(1, { given: { boxes: false } }), '- [ ]');
  assert.equal(await put(1, { given: { moveChecked: false } }), '- [ ] ');
});

test("paste from Joplin's menu makes items of the lines", async () => {
  const paste = async (text, word, insert, given) => {
    const editor = await joplin(text, given), at = text.indexOf(word) + word.length;
    return editor.send({ changes: { from: at, insert }, selection: { anchor: at + insert.length }, userEvent: 'input.paste' });
  };
  assert.equal(await paste(LIST, 'milk', ', and\neggs\n- salt'), LIST.replace('milk', 'milk, and\n- [ ] eggs\n- [ ] salt'));
  assert.equal(await paste(LIST, 'tea', ', and\neggs'), LIST.replace('tea', 'tea, and\n- [x] eggs'));
  assert.equal(await paste(LIST, 'tea', ', and\neggs', { moveChecked: false }), LIST.replace('tea', 'tea, and\n- [ ] eggs'));
  assert.equal(await paste(LIST, 'milk', ' and eggs'), LIST.replace('milk', 'milk and eggs'));
  assert.equal(await paste(LIST, 'Groceries', '\neggs\nsalt'), LIST.replace('Groceries', 'Groceries\neggs\nsalt'));
});

test('off in the settings, or in the old editor, Joplin keeps its lists as they are', async () => {
  assert.equal((await joplin(LIST)).added, 1);
  const off = await joplin(LIST, { lists: false });
  assert.equal(off.added, 0);
  assert.equal(off.send(tick(off, 'bread')), LIST.replace('[ ] bread', '[x] bread'));
  await loaded.exports.default({ postMessage: () => assert.fail('asked') }).plugin({ cm6: null });
});

test('until the plugin listens, the script asks again', async () => {
  const open = async (answers) => {
    const extensions = [];
    let asked = 0;
    await loaded.exports.default({ postMessage: async () => answers[asked++] }).plugin({
      cm6: {}, editor: { state: EditorState.create({ extensions: noteIdFacet.of('n1') }) }, joplinExtensions: { noteIdFacet, setNoteIdEffect }, addExtension: (extension) => extensions.push(extension),
    });
    return [asked, extensions.length];
  };
  // Joplin answers nothing while no one listens; null counts as nothing too.
  assert.deepEqual(await open([undefined, null, { lists: true, moveChecked: true, boxes: true, folded: [] }]), [3, 1]);
  // No one ever: it stops asking, and Joplin keeps its lists as they are.
  assert.deepEqual(await open([]), [10, 0]);
});

// The plugin's side (src/listEditor.ts), with a made-up Joplin.
const scratch = mkdtempSync(join(root, 'node_modules/.list-editor-test-'));
after(() => { rmSync(scratch, { recursive: true, force: true }); delete globalThis.__jotdropListTestApi; });

test('the plugin gives the settings, keeps the folded notes and says what went along', async () => {
  const settings = { listTools: true, moveChecked: false, foldedNotes: [] }, toasts = [], calls = [];
  let answer;
  globalThis.__jotdropListTestApi = {
    settings: { value: async (key) => settings[key], setValue: async (key, value) => { settings[key] = value; }, globalValue: async (key) => key === 'editor.inlineRendering' },
    contentScripts: { onMessage: async (id, callback) => { calls.push(`onMessage ${id}`); answer = callback; }, register: async (type, id, path) => { calls.push(`register ${type} ${id} ${path}`); } },
    views: { dialogs: { showToast: async ({ message }) => { toasts.push(message); } } },
  };
  const outfile = join(scratch, 'listEditor.mjs');
  await build({
    entryPoints: [join(root, 'src/listEditor.ts')], outfile, bundle: true, format: 'esm',
    plugins: [{ name: 'fake-api', setup(to) {
      to.onResolve({ filter: /^api(?:\/types)?$/ }, (args) => ({ path: args.path, namespace: 'fake-api' }));
      to.onLoad({ filter: /^api$/, namespace: 'fake-api' }, () => ({ contents: 'export default globalThis.__jotdropListTestApi' }));
      to.onLoad({ filter: /^api\/types$/, namespace: 'fake-api' }, () => ({ contents: "export const ContentScriptType = { CodeMirrorPlugin: 'codeMirrorPlugin' }; export const ToastType = { Info: 'info' };" }));
    } }],
  });
  await (await import(`file://${outfile.replace(/\\/g, '/').replace(/^(?!\/)/, '/')}`)).setupListEditor();
  // The script first: Joplin warns about a listener for a script it does not know yet.
  assert.deepEqual(calls, ['register codeMirrorPlugin jotdropLists ./listEditor.js', 'onMessage jotdropLists']);
  assert.deepEqual(await answer({ type: 'load' }), { lists: true, moveChecked: false, boxes: true, folded: [] });

  for (let index = 0; index < 305; index++) await answer({ type: 'fold', id: `n${index}`, folded: true });
  assert.equal(settings.foldedNotes.length, 300);
  assert.deepEqual([settings.foldedNotes[0], settings.foldedNotes.at(-1)], ['n5', 'n304']);
  await answer({ type: 'fold', id: 'n5', folded: true });
  assert.deepEqual([settings.foldedNotes.length, settings.foldedNotes.at(-1)], [300, 'n5']);
  await answer({ type: 'fold', id: 'n5', folded: false });
  assert.ok(!settings.foldedNotes.includes('n5'));

  await answer({ type: 'deleted', count: 1 });
  await answer({ type: 'deleted', count: 3 });
  assert.deepEqual(toasts, ['Item and 1 sub-item deleted', 'Item and 3 sub-items deleted']);
});
