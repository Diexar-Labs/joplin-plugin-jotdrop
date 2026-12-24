import { activeFormats, applyFormat, checklistEdit, indentEdit, listEnterEdit, pasteLinesEdit } from '../cloud-shared/format.mjs';

// The text box of a new note, as the formatting buttons see it. The rules are the shared ones (cloud-shared/format.mjs):
// each action is one replacement in the text, or null when there is nothing to do.

/** Puts one replacement in the box; through the browser, so that Ctrl+Z takes it back. */
export function replaceIn(area, edit) {
  if (!edit) return false;
  area.focus();
  area.setSelectionRange(edit.from, edit.to);
  const done = edit.insert ? document.execCommand('insertText', false, edit.insert) : edit.from === edit.to || document.execCommand('delete');
  if (!done) {
    area.setRangeText(edit.insert, edit.from, edit.to, 'end');
    area.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const at = edit.selFrom ?? edit.from + edit.insert.length;
  area.setSelectionRange(at, edit.selTo ?? at);
  return true;
}

export function formatIn(area, command) {
  const { value, selectionStart: from, selectionEnd: to } = area;
  const edit = command === 'checklist' ? checklistEdit(value, from, to)
    : command === 'indent' || command === 'outdent' ? indentEdit(value, from, to, command === 'indent' ? 'in' : 'out')
      : applyFormat(value, from, to, command);
  if (!replaceIn(area, edit)) area.focus();
}

export const formatsIn = (area) => activeFormats(area.value, area.selectionStart, area.selectionEnd);

/** The chosen words become a link; without a choice the address itself goes in, which Joplin shows as a link. */
export function linkEdit(text, from, to, address) {
  const typed = address.trim();
  if (!typed) return null;
  const url = (/^[a-z][a-z\d+.-]*:/i.test(typed) ? typed : `https://${typed}`).replace(/\s/g, '%20').replace(/\(/g, '%28').replace(/\)/g, '%29');
  return { from, to, insert: from === to ? url : `[${text.slice(from, to)}](${url})` };
}

/** What the keyboard does in a list: Enter goes on with it, Tab changes the level, and several pasted lines are several items. */
export function listKeys(area) {
  // Not on keydown: a phone's keyboard does not say there which key it was.
  area.addEventListener('beforeinput', (e) => {
    if (!e.cancelable || (e.inputType !== 'insertLineBreak' && e.inputType !== 'insertParagraph')) return;
    const edit = listEnterEdit(area.value, area.selectionStart, area.selectionEnd);
    if (!edit) return;
    e.preventDefault();
    replaceIn(area, edit);
  });
  area.addEventListener('keydown', (e) => {
    if (e.isComposing || e.altKey) return;
    const mod = e.ctrlKey || e.metaKey, key = e.key.toLowerCase();
    if (mod && !e.shiftKey && (key === 'b' || key === 'i')) {
      e.preventDefault();
      formatIn(area, key === 'b' ? 'bold' : 'italic');
    } else if (key === 'tab' && !mod) {
      // Off a list, and where the level cannot change, Tab leaves the box as everywhere else.
      const edit = indentEdit(area.value, area.selectionStart, area.selectionEnd, e.shiftKey ? 'out' : 'in');
      if (!edit) return;
      e.preventDefault();
      replaceIn(area, edit);
    }
  });
  area.addEventListener('paste', (e) => {
    const pasted = e.clipboardData?.getData('text/plain');
    const edit = pasted ? pasteLinesEdit(area.value, area.selectionStart, area.selectionEnd, pasted) : null;
    if (!edit) return;
    e.preventDefault();
    replaceIn(area, edit);
  });
}
