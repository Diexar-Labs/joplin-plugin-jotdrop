// JotDrop's checklists in Joplin's own Markdown editor (#77, design checklists-77-v2, part 10). The layer itself is the
// shared one (cloud-shared/list-grips.mjs): handles, a cross, Alt+arrows, and the ticked end of a list under a header
// that folds. This file is what Joplin needs around it. Joplin keeps drawing the text and its boxes itself.
import { EditorSelection, EditorState, Transaction } from '@codemirror/state';
import { EditorView, ViewPlugin } from '@codemirror/view';
import { isolateHistory } from '@codemirror/commands';
import { checkedTail, linePrefix, listLevels, pasteLinesEdit, tickEdit } from '../cloud-shared/format.mjs';
import { checkedPartChanged, listGrips } from '../cloud-shared/list-grips.mjs';

/** The type of the effect `view.dispatch` scrolls with; Joplin's search shows a match with it. */
const scrollTo = EditorView.scrollIntoView(0);

/** This near the top or bottom of the window, in px, the page scrolls along with a drag; the layer does the same in its own scroller. */
const SCROLL_EDGE = 40;

/** This long after a finger came down on the editor or left it, in ms, a caret that moves is taken for its doing: a tap, or a finger held still. CodeMirror itself gives it 50, too short for most taps. */
const TAP = 1000;

/** The only change of a transaction as { from, to, insert }, or null when it makes none or more than one. */
function onlyChange(tr) {
  const found = [];
  tr.changes.iterChanges((from, to, _start, _end, insert) => found.push({ from, to, insert: insert.toString() }), true);
  return found.length === 1 ? found[0] : null;
}

/** The ticked ends of the lists of a text, as places in it. */
const tailRanges = (doc) => checkedTail(doc.toString()).map((tail) => ({ from: doc.line(tail.from + 1).from, to: doc.line(tail.to + 1).to }));

/** The lines of a paste after the first with their empty boxes ticked: pasted among ticked items they are ticked items. */
const ticked = (insert) => insert.split('\n').map((line, index) => {
  const prefix = index ? linePrefix(line) : null;
  if (prefix?.kind !== 'task' || prefix.checked) return line;
  const box = line.indexOf('[', prefix.markFrom) + 1;
  return `${line.slice(0, box)}x${line.slice(box + 1)}`;
}).join('\n');

/** How far one level of a list stands further in Joplin's editor, in px: it leaves the tab in front of an item as it is. */
function tabWidth(view) {
  const page = view.dom.ownerDocument, pen = page.createElement('canvas').getContext('2d');
  pen.font = page.defaultView.getComputedStyle(view.contentDOM).font;
  return pen.measureText(' ').width * view.state.tabSize;
}

/**
 * On a phone Joplin's editor is as high as its text, and the page around it scrolls. The layer only scrolls the editor
 * along with a drag, so this scrolls the page. The same pointer once more makes the layer look where the item is now.
 */
const pageAlong = ViewPlugin.fromClass(class {
  constructor(view) {
    this.view = view;
    this.last = null;
    this.wait = 0;
    this.onMove = (event) => {
      this.last = event.buttons ? event : null;
      if (this.last && !this.wait) this.wait = requestAnimationFrame(() => { this.wait = 0; this.frame(); });
    };
    this.onEnd = () => { this.last = null; };
    const page = view.dom.ownerDocument;
    page.addEventListener('pointermove', this.onMove, true);
    for (const name of ['pointerup', 'pointercancel']) page.addEventListener(name, this.onEnd, true);
  }

  frame() {
    const { last, view } = this, page = view.dom.ownerDocument, win = page.defaultView;
    if (!last || !view.scrollDOM.querySelector(':scope > .cm-jd-carry')) return;
    // Only where the editor goes on outside the window: with a scroller of its own, as on a desktop, it never does.
    const box = view.scrollDOM.getBoundingClientRect(), y = last.clientY, low = win.innerHeight - SCROLL_EDGE;
    const past = box.top < 0 && y < SCROLL_EDGE ? y - SCROLL_EDGE : box.bottom > win.innerHeight && y > low ? y - low : 0;
    if (!past) return;
    const was = win.scrollY;
    win.scrollBy(0, Math.sign(past) * Math.min(16, 1 + Math.ceil(Math.abs(past) / 4)));
    if (win.scrollY !== was) page.dispatchEvent(new win.PointerEvent('pointermove', last));
  }

  destroy() {
    const page = this.view.dom.ownerDocument;
    cancelAnimationFrame(this.wait);
    page.removeEventListener('pointermove', this.onMove, true);
    for (const name of ['pointerup', 'pointercancel']) page.removeEventListener(name, this.onEnd, true);
  }
});

/**
 * joplinLists({ moveChecked, boxes, folded, noteId, setNoteIdEffect, tell }) → a CodeMirror extension.
 * `moveChecked` is "Move checked items to the bottom", `boxes` whether Joplin draws the boxes ("Render markup in
 * editor"): with both, the ticked end of a list gets its header. `folded` are the ids of the notes it is folded in.
 * `noteId` is the note that is open now; one editor shows one note after another, and `setNoteIdEffect` is how Joplin
 * says which. `tell(message)` reaches the plugin: { type: 'fold', id, folded } and { type: 'deleted', count }.
 */
export function joplinLists({ moveChecked, boxes, folded, noteId, setNoteIdEffect, tell }) {
  const notes = new Set(folded), part = moveChecked && boxes;
  let pasting = false, touched = 0;

  function fold(value) {
    if (value) notes.add(noteId); else notes.delete(noteId);
    tell({ type: 'fold', id: noteId, folded: value });
  }

  // Another note in the same editor: its own fold. In the transaction that brings its text, so it never shows otherwise.
  const otherNote = EditorState.transactionFilter.of((tr) => {
    const effect = tr.effects.find((one) => one.is(setNoteIdEffect));
    if (!effect) return tr;
    noteId = effect.value;
    return [tr, { effects: checkedPartChanged.of(null) }];
  });

  // Joplin's own box, and Ctrl+click on a box in the text, put `[x]` for `[ ]` or the other way round, as one change
  // without a user event. The core makes the same tick with the tasks under it, and with the move to the bottom.
  const tick = EditorState.transactionFilter.of((tr) => {
    if (!tr.docChanged || tr.annotation(Transaction.userEvent) !== undefined) return tr;
    const change = onlyChange(tr), { doc, selection: { main } } = tr.startState;
    if (!change || !/^\[[ x]\]$/.test(change.insert)) return tr;
    const was = doc.sliceString(change.from, change.to);
    if (was === change.insert || !/^\[[ x]\]$/.test(was)) return tr;
    const line = doc.lineAt(change.from), prefix = linePrefix(line.text);
    if (prefix.kind !== 'task' || line.from + line.text.indexOf('[', prefix.markFrom) !== change.from) return tr;
    const edit = tickEdit(doc.toString(), line.number - 1, moveChecked, main.from, main.to);
    if (!edit) return tr;
    return {
      changes: { from: edit.from, to: edit.to, insert: edit.insert },
      selection: EditorSelection.single(edit.selFrom, edit.selTo),
      annotations: isolateHistory.of('full'),
      userEvent: 'input.check',
    };
  });

  // Paste from Joplin's menu goes straight into the text, past the paste event the layer listens to: here the same
  // lines become items. What came through the event is as the layer or CodeMirror left it.
  const menuPaste = EditorState.transactionFilter.of((tr) => {
    if (pasting || !tr.docChanged || !tr.isUserEvent('input.paste')) return tr;
    const change = onlyChange(tr), { doc } = tr.startState;
    const edit = change && pasteLinesEdit(doc.toString(), change.from, change.to, change.insert);
    if (!edit) return tr;
    const among = part && tailRanges(doc).some((range) => change.from >= range.from && change.from <= range.to);
    return { changes: { from: edit.from, to: edit.to, insert: among ? ticked(edit.insert) : edit.insert }, selection: { anchor: edit.selFrom }, userEvent: 'input.paste', scrollIntoView: true };
  });
  const pasteEvent = EditorView.domEventObservers({
    paste() { pasting = true; setTimeout(() => { pasting = false; }, 0); },
  });

  // Joplin's search selects a match, or only scrolls to it. A match among folded items opens them, else it stays out of sight.
  const search = EditorState.transactionFilter.of((tr) => {
    if (!part || tr.docChanged || !notes.has(noteId)) return tr;
    const event = tr.annotation(Transaction.userEvent), places = [];
    if (tr.selection && !tr.selection.main.empty && (event === undefined || event === 'select.search')) places.push(tr.selection.main);
    for (const effect of tr.effects) if (effect.is(scrollTo.type)) places.push(effect.value.range);
    if (!places.length) return tr;
    const ranges = tailRanges(tr.startState.doc);
    if (!places.some((place) => ranges.some((range) => place.from >= range.from && place.to <= range.to))) return tr;
    fold(false);
    return [tr, { effects: checkedPartChanged.of(null) }];
  });

  // Joplin has CodeMirror draw the caret, and a caret without a side of its own stands by what comes after it: at the
  // end of a task that is the cross, on the far side of the line. On the side before, it stands behind the words.
  const caretSide = EditorState.transactionFilter.of((tr) => {
    if (!tr.selection && !tr.docChanged) return tr;
    const { main, mainIndex, ranges } = tr.newSelection, line = tr.newDoc.lineAt(main.head);
    if (!main.empty || main.assoc < 0 || main.head !== line.to || linePrefix(line.text).kind !== 'task') return tr;
    const caret = EditorSelection.cursor(main.head, -1, undefined, main.goalColumn);
    return [tr, { selection: EditorSelection.create(ranges.map((range) => (range === main ? caret : range)), mainIndex), sequential: true }];
  });

  // Right behind its box Joplin shows a task as `- [ ]`, in red, and a tap just beside the box lands there. Such a tap
  // goes to the words. Not for who is at the box already, or gets there with the arrow keys: they want those characters.
  const besideBox = EditorState.transactionFilter.of((tr) => {
    const event = tr.annotation(Transaction.userEvent);
    if (!boxes || !tr.selection || tr.docChanged || !(event === 'select.pointer' || (event === 'select' && Date.now() - touched < TAP))) return tr;
    const { main, mainIndex, ranges } = tr.newSelection, { doc } = tr.startState, line = doc.lineAt(main.head), prefix = linePrefix(line.text);
    if (!main.empty || prefix.kind !== 'task') return tr;
    const behind = line.from + line.text.indexOf(']', prefix.markFrom) + 1, words = line.from + prefix.markTo, was = tr.startState.selection.main;
    if (main.head !== behind || words === behind || (was.empty && was.head > line.from + prefix.markFrom && was.head <= behind)) return tr;
    if (listLevels(doc.toString())[line.number - 1] < 0) return tr;
    return [tr, { selection: EditorSelection.create(ranges.map((range) => (range === main ? EditorSelection.cursor(words) : range)), mainIndex), sequential: true }];
  });
  const touch = EditorView.domEventObservers({
    touchstart() { touched = Date.now(); },
    touchend() { touched = Date.now(); },
    keydown() { touched = 0; },
  });

  // Joplin makes the editor read-only, or no longer, after the text of the note is in it: the layer looks again.
  const readOnly = EditorView.updateListener.of((update) => {
    if (update.startState.readOnly !== update.state.readOnly) update.view.dispatch({ effects: checkedPartChanged.of(null) });
  });

  return [
    // Before the layer, so CodeMirror asks it last: it looks at where the caret ends up.
    caretSide, besideBox,
    listGrips({
      onDeleted: (count) => { if (count) tell({ type: 'deleted', count }); },
      levelWidth: tabWidth,
      checkedPart: { on: () => part, folded: () => notes.has(noteId), onFold: fold },
    }),
    // After the layer: CodeMirror asks these filters first, and the layer's own look at what they made of it.
    otherNote, tick, menuPaste, search,
    pasteEvent, touch, readOnly, pageAlong,
    EditorView.theme({
      // The room for the handle is a border here, not a padding: Rich Markdown puts a padding of its own on the lines of
      // a list, for its hanging indent. Joplin's own rule for the padding of a line is a strong one too.
      '&.cm-editor .cm-scroller .cm-line.cm-jd-shift': { paddingInlineStart: '0', borderInlineStart: 'var(--jd-grip-room) solid transparent' },
      '&.cm-editor .cm-scroller .cm-line.cm-jd-task': { paddingInlineEnd: 'var(--jd-cross-room)' },
      '&.cm-editor .cm-line .cm-jd-grip': { insetInlineStart: 'calc(-1 * var(--jd-grip-room))' },
      // Joplin dims a ticked task, all of its line (0.69 in Joplin 3.7), except the line with the caret. Its handle stays as
      // the handles of the other tasks are; under the pointer it gets as strong as the line lets it.
      '& .cm-line.cm-md-completed-item > .cm-jd-grip': { opacity: String(0.45 / 0.69) },
      // No & in a rule inside @media: there it stands for the @media itself.
      '@media (hover: hover)': { '.cm-line.cm-md-completed-item > .cm-jd-grip:hover': { opacity: '1' } },
      // Windows draws a transparent border in its high contrast themes. As strong as the rule for the border above, and
      // after it.
      '@media (forced-colors: active)': { '.cm-scroller .cm-content .cm-line.cm-jd-shift': { borderColor: 'Canvas' } },
      // A dragged item has the ground of the editor, whatever Joplin's theme. A stronger rule than the layer's own: when
      // this script loads a second time in a page, the layer's rules come last.
      '& .cm-scroller, & .cm-scroller .cm-jd-carry': { backgroundColor: 'inherit' },
    }),
    // Joplin's box makes a task line higher, all of it below the words, so the box touches the top of the frame. The frame
    // of a dragged task, and of the place where it landed, reaches 4px higher (on the desktop that is as far above the box
    // as below it, on Android a little less); the lines in it stay where they are. Never above the top of the text, where
    // the editor would cut it off: the copy goes no higher than that, the frame reaches less far.
    boxes ? EditorView.theme({
      '& .cm-scroller .cm-jd-carry': { marginTop: '-4px', paddingTop: '4px', transform: 'translate(var(--jd-x, 0px), max(var(--jd-y, 0px), 4px))' },
      '& .cm-scroller .cm-jd-frame': { marginTop: 'calc(-1 * min(4px, var(--jd-y, 0px)))', height: 'calc(var(--jd-h, 0px) + min(4px, var(--jd-y, 0px)))' },
    }) : [],
  ];
}

export default (context) => ({
  plugin: async (control) => {
    // Joplin's old editor (CodeMirror 5) keeps its lists as they are.
    if (!control.cm6) return;
    // The plugin registers this script before it listens (src/listEditor.ts): until it does, Joplin answers nothing.
    let given = await context.postMessage({ type: 'load' });
    for (let asked = 1; given == null && asked < 10; asked++) {
      await new Promise((done) => setTimeout(done, 100));
      given = await context.postMessage({ type: 'load' });
    }
    if (!given?.lists) return;
    const { noteIdFacet, setNoteIdEffect } = control.joplinExtensions;
    control.addExtension(joplinLists({
      ...given,
      noteId: control.editor.state.facet(noteIdFacet),
      setNoteIdEffect,
      tell: (message) => { void context.postMessage(message); },
    }));
  },
});
