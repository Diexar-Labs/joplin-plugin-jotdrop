"""Run after npm run build: python test/list-editor-browser.py. The checklists in Joplin's own Markdown editor.

dist/listEditor.js in a plain CodeMirror of the version Joplin 3.5 has (package.json), with Joplin's padding on its lines,
the caret drawn by CodeMirror as in Joplin, and a made-up bridge to the plugin. The handle with a mouse and with a finger, Escape, the cross, the header that folds,
a read-only note, a dark theme, and a page that scrolls around the editor as in Joplin on a phone. Joplin's own boxes are not here: what a tick does is in test/list-editor.test.mjs."""
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
LIST = "Groceries\n\n- [ ] milk\n- [ ] bread\n\t- [ ] rye\n- [ ] cheese\n- [x] tea\n- [x] jam"
CODEMIRROR = "export * as state from '@codemirror/state'; export * as view from '@codemirror/view'; export * as commands from '@codemirror/commands';"
OPEN = """async ({ script, text, given, readOnly, dark, indent, high, joplinBoxes }) => {
  const { state, view, commands } = CM, { EditorState, Facet, StateEffect } = state, { EditorView } = view, extensions = [];
  // Joplin's own boxes ("Render markup in editor"): its widget and its rule for it (Joplin 3.7), in the font of its desktop editor.
  class Box extends view.WidgetType {
    constructor(checked) { super(); this.checked = checked; }
    eq(other) { return other.checked === this.checked; }
    toDOM() { const span = document.createElement('span'), input = document.createElement('input'); span.className = 'cm-ext-checkbox-toggle -depth-1'; input.type = 'checkbox'; input.checked = this.checked; span.append(input); return span; }
  }
  // Joplin also dims a ticked task, except on the line with the caret.
  const boxes = !joplinBoxes ? [] : [
    EditorView.decorations.of((one) => view.Decoration.set([...Array(one.state.doc.lines).keys()].flatMap((index) => {
      const line = one.state.doc.line(index + 1), found = /^(\\s*)[-*] \\[([ x])\\]/.exec(line.text);
      if (!found) return [];
      const caret = one.state.doc.lineAt(one.state.selection.main.head).number === line.number;
      return [...(found[2] === 'x' && !caret ? [view.Decoration.line({ class: 'cm-md-completed-item' }).range(line.from)] : []),
        view.Decoration.replace({ widget: new Box(found[2] === 'x') }).range(line.from + found[1].length, line.from + found[0].length)];
    }), true)),
    EditorView.theme({
      '& .cm-ext-checkbox-toggle > input': { fontSize: 'inherit', width: '1.1em', height: '1.1em', margin: '4px', verticalAlign: 'middle', transform: 'translateY(calc(-0.1em - 1px))' },
      '& .cm-content': { fontFamily: 'Arial, sans-serif', fontSize: '15px', lineHeight: '1.55' },
      '& .cm-md-completed-item': { opacity: '0.69' },
    }),
  ];
  const noteIdFacet = Facet.define({ combine: (values) => values[0] ?? '' }), setNoteIdEffect = StateEffect.define();
  const lock = new state.Compartment();
  window.setReadOnly = (value) => editor.dispatch({ effects: lock.reconfigure(EditorState.readOnly.of(value)) });
  window.told = [];
  window.editor?.destroy();
  const module = { exports: {} };
  new Function('module', 'exports', 'require', script)(module, module.exports, (name) => CM[name.replace('@codemirror/', '')]);
  const context = { postMessage: async (message) => message.type === 'load' ? { lists: true, moveChecked: true, boxes: true, folded: [], ...given } : void told.push(message) };
  await module.exports.default(context).plugin({ cm6: {}, editor: { state: EditorState.create({ extensions: noteIdFacet.of('n1') }) }, joplinExtensions: { noteIdFacet, setNoteIdEffect }, addExtension: (extension) => extensions.push(extension) });
  window.editor = new EditorView({ parent: document.body, state: EditorState.create({ doc: text, extensions: [
    commands.history(), view.keymap.of([...commands.defaultKeymap, ...commands.historyKeymap]), noteIdFacet.of('n1'), view.drawSelection(), lock.of(EditorState.readOnly.of(readOnly)), EditorView.lineWrapping,
    EditorView.theme({ '&': { height: high ? 'auto' : '400px', backgroundColor: dark ? 'rgb(29, 32, 36)' : 'rgb(255, 255, 255)', color: dark ? 'rgb(221, 221, 221)' : 'rgb(50, 55, 59)' }, '& .cm-scroller': { overflow: 'auto' }, '&:not(:has(> .cm-scroller > .cm-gutters)) .cm-line': { paddingLeft: '1px' } }, { dark }),
    ...boxes, ...extensions, indent ? view.EditorView.decorations.of(view.Decoration.set([view.Decoration.line({ attributes: { style: indent } }).range(text.indexOf('- [ ] bread'))])) : [],
  ] }) });
}"""
STATE = """() => ({
  text: editor.state.doc.toString(), told, focus: editor.hasFocus,
  lines: [...editor.contentDOM.querySelectorAll(':scope > .cm-line')].map((line) => {
    const at = (name) => { const box = line.querySelector(name)?.getBoundingClientRect(); return box && { x: box.x + box.width / 2, y: box.y + box.height / 2, left: box.left, right: box.right }; };
    const box = line.getBoundingClientRect();
    return { text: line.textContent, top: box.top, bottom: box.bottom, right: box.right, start: (() => { const words = document.createRange(), node = [...line.childNodes].find((child) => child.nodeType === 3); if (node) words.selectNode(node); return words.getBoundingClientRect().left; })(), hidden: getComputedStyle(line).visibility === 'hidden', grip: at('.cm-jd-grip'), cross: at('.cm-jd-cross') };
  }),
  parts: [...editor.dom.querySelectorAll('.cm-jd-part')].map((part) => part.innerText.replace(/\\n/g, ' ')),
  carry: (() => { const carry = editor.dom.querySelector('.cm-jd-carry'); return carry && { text: carry.textContent, left: carry.getBoundingClientRect().left, ground: getComputedStyle(carry).backgroundColor }; })(),
})"""


def main():
    codemirror = subprocess.run(["node", "node_modules/esbuild/bin/esbuild", "--bundle", "--format=iife", "--global-name=CM"], input=CODEMIRROR, cwd=ROOT, capture_output=True, text=True, encoding="utf-8", check=True).stdout
    script = (ROOT / "dist/listEditor.js").read_text(encoding="utf-8")

    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge")

        def start(touch=False):
            page = browser.new_context(viewport={"width": 700, "height": 500}, has_touch=touch, is_mobile=touch).new_page()
            page.jd_errors = []
            page.on("pageerror", lambda error: page.jd_errors.append(str(error)))
            page.set_content('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0">')
            page.add_script_tag(content=codemirror)
            return page

        def open_note(page, text=LIST, read_only=False, dark=False, indent=None, high=False, joplin_boxes=False, **given):
            page.evaluate(OPEN, {"script": script, "text": text, "given": given, "readOnly": read_only, "dark": dark, "indent": indent, "high": high, "joplinBoxes": joplin_boxes})
            page.wait_for_timeout(100)

        def row(page, word):
            return next(line for line in page.evaluate(STATE)["lines"] if word in line["text"])

        def text(page):
            return page.evaluate(STATE)["text"]

        def drag(page, word, to_y, dx=0, during=None, release=True):
            grip = row(page, word)["grip"]
            page.mouse.move(grip["x"], grip["y"])
            page.mouse.down()
            page.mouse.move(grip["x"] + dx, to_y, steps=8)
            page.wait_for_timeout(250)
            seen = page.evaluate(STATE)
            if release:
                page.mouse.up()
                page.wait_for_timeout(250)
            return seen

        page = start()
        open_note(page)
        seen = page.evaluate(STATE)
        assert [line["text"].strip()[6:] for line in seen["lines"] if line["grip"]] == ["milk", "bread", "rye", "cheese", "tea", "jam"], seen
        assert seen["parts"] == ["+ List item ▾ 2 checked items"], seen["parts"]
        assert not any(line["cross"] for line in seen["lines"]), "a cross without a caret"
        # Joplin's own padding gives way on the lines of the list, and only there: the words stand right after the handle.
        milk = row(page, "milk")
        assert (milk["start"], milk["grip"]["left"], milk["grip"]["right"], row(page, "Groceries")["start"]) == (20, 0, 20, 1), seen

        # A plugin that indents the lines of a list itself (Rich Markdown) adds its own to ours, in the style of the line.
        open_note(page, indent="padding-left: 29px; text-indent: -28px")
        bread = row(page, "bread")
        assert (bread["start"], bread["grip"]["left"], bread["grip"]["right"]) == (21, 0, 20), bread
        open_note(page)

        # A mouse on the handle.
        seen = drag(page, "milk", row(page, "cheese")["bottom"] - 4)
        assert "milk" in seen["carry"]["text"], seen
        assert seen["carry"]["ground"] == "rgb(255, 255, 255)", seen["carry"]
        assert [line["text"].strip()[6:] for line in seen["lines"] if line["hidden"]] == ["milk"], seen
        assert seen["text"] == LIST, "the text changed before the drop"
        moved = LIST.replace("- [ ] milk\n", "").replace("cheese\n", "cheese\n- [ ] milk\n")
        assert text(page) == moved, text(page)
        assert page.evaluate(STATE)["carry"] is None
        page.locator(".cm-content").focus()
        page.keyboard.press("Control+z")
        assert text(page) == LIST, text(page)
        drag(page, "bread", row(page, "milk")["top"] + 2)
        assert text(page) == "Groceries\n\n- [ ] bread\n\t- [ ] rye\n- [ ] milk\n- [ ] cheese\n- [x] tea\n- [x] jam", text(page)
        open_note(page)
        seen = drag(page, "cheese", row(page, "cheese")["grip"]["y"], dx=30)
        assert text(page) == LIST.replace("- [ ] cheese", "\t- [ ] cheese"), text(page)
        # One level further in is as far as a tab is wide in this editor.
        tab = page.evaluate("() => { const pen = document.createElement('canvas').getContext('2d'); pen.font = getComputedStyle(editor.contentDOM).font; return pen.measureText(' ').width * editor.state.tabSize; }")
        assert abs(seen["carry"]["left"] - tab) < 1, (seen["carry"], tab)
        open_note(page)
        drag(page, "milk", row(page, "jam")["bottom"])
        assert text(page) == moved, "an open task went past the header"
        open_note(page)
        drag(page, "milk", row(page, "cheese")["bottom"], release=False)
        page.keyboard.press("Escape")
        page.mouse.up()
        page.wait_for_timeout(250)
        seen = page.evaluate(STATE)
        assert (seen["text"], seen["carry"]) == (LIST, None), seen

        # The cross: at the caret, with the sub-items, and the plugin hears how many.
        bread = row(page, "bread")
        page.mouse.click(bread["right"] - 60, (bread["top"] + bread["bottom"]) / 2)
        seen = page.evaluate(STATE)
        assert ["bread" in line["text"] for line in seen["lines"] if line["cross"]] == [True], seen
        # Held in the empty part of the line with the caret, a finger on a phone selects what stands behind the words.
        # Nothing stands there: not the cross, and not the room CodeMirror keeps for a caret next to it. The editor put such
        # a selection back to the caret under the finger, and Android's menu (Paste, Select all) went away. Issue #82.
        after = page.evaluate("""() => {
          const line = [...editor.contentDOM.querySelectorAll(':scope > .cm-line')].find((one) => one.querySelector('.cm-jd-cross')), kids = [...line.childNodes];
          const words = kids.findLastIndex((kid) => kid.nodeType === 3 || (kid.contentEditable !== 'false' && kid.textContent));
          return kids.slice(words + 1).filter((kid) => kid.nodeName !== 'BR').map((kid) => `${kid.nodeName}.${kid.className}`);
        }""")
        assert after == [], after
        cross = row(page, "bread")["cross"]
        page.mouse.click(cross["x"], cross["y"])
        seen = page.evaluate(STATE)
        assert seen["text"] == "Groceries\n\n- [ ] milk\n- [ ] cheese\n- [x] tea\n- [x] jam", seen["text"]
        assert seen["told"] == [{"type": "deleted", "count": 1}], seen["told"]
        page.keyboard.press("Control+z")
        assert text(page) == LIST, text(page)

        # The caret stands behind the words, not by the cross, however it got there.
        def caret():
            page.wait_for_timeout(50)
            return page.evaluate("""() => {
              const line = [...editor.contentDOM.querySelectorAll(':scope > .cm-line')].find((one) => one.querySelector('.cm-jd-cross')), words = document.createRange();
              words.selectNodeContents([...line.childNodes].findLast((child) => child.nodeType === 3));
              return [line.textContent.trim().slice(6), Math.round(editor.dom.querySelector('.cm-cursor-primary').getBoundingClientRect().left - words.getBoundingClientRect().right)];
            }""")

        def behind(word):
            page.mouse.click(300, (row(page, word)["top"] + row(page, word)["bottom"]) / 2)

        open_note(page)
        behind("bread")
        found = [caret()]
        page.keyboard.press("s")
        found.append(caret())
        page.keyboard.press("Control+z")
        found.append(caret())
        page.keyboard.press("Control+y")
        found.append(caret())
        page.keyboard.press("Home")
        page.keyboard.press("End")
        found.append(caret())
        page.keyboard.press("ArrowDown")
        page.keyboard.press("End")
        found.append(caret())
        cross = row(page, "rye")["cross"]
        page.mouse.click(cross["x"], cross["y"])
        found.append(caret())
        page.locator(".cm-jd-add").click()
        page.keyboard.press("x")
        found.append(caret())
        page.evaluate("() => editor.dispatch({ selection: { anchor: editor.state.doc.toString().indexOf('milk') + 4 } })")
        found.append(caret())
        assert [word for word, _ in found] == ["bread", "breads", "bread", "breads", "breads", "rye", "breads", "x", "milk"], found
        assert all(abs(off) <= 1 for _, off in found), found

        # The cross stands at the start of its line (#82) and is drawn at the end. End, Shift+End, and a mouse that selects
        # as far as the cross reach the end of the words, not the start of the line; and the item stays.
        def upto():
            return page.evaluate("() => { const { doc, selection: { main } } = editor.state, line = doc.lineAt(main.head); return [doc.sliceString(main.from, main.to), doc.sliceString(line.from, main.head)]; }")

        open_note(page)
        behind("rye")
        page.keyboard.press("ArrowLeft")
        page.keyboard.press("ArrowLeft")
        page.keyboard.press("End")
        found = [upto()]
        page.keyboard.press("ArrowLeft")
        page.keyboard.press("ArrowLeft")
        page.keyboard.press("Shift+End")
        found.append(upto())
        milk = row(page, "milk")
        page.mouse.click(milk["start"] + 2, (milk["top"] + milk["bottom"]) / 2)
        cross = row(page, "milk")["cross"]
        page.mouse.move(milk["start"] + 2, cross["y"])
        page.mouse.down()
        page.mouse.move(cross["x"], cross["y"], steps=6)
        page.mouse.up()
        found.append(upto()[1])
        assert found == [["", "\t- [ ] rye"], ["ye", "\t- [ ] rye"], "- [ ] milk"] and text(page) == LIST, (found, text(page))

        # A click right behind the box goes to the words; the arrow keys do get at the box.
        def before():
            return page.evaluate("() => { const { doc, selection: { main } } = editor.state; return doc.sliceString(doc.lineAt(main.head).from, main.head); }")

        def behind_box(word):
            return page.evaluate("(word) => { const { doc } = editor.state, line = doc.lineAt(doc.toString().indexOf(word)), box = editor.coordsAtPos(line.from + line.text.indexOf(']') + 1); return { x: box.left, y: (box.top + box.bottom) / 2 }; }", word)

        open_note(page)
        spot = behind_box("rye")
        page.mouse.click(spot["x"], spot["y"])
        found = [before()]
        page.keyboard.press("ArrowLeft")
        found.append(before())
        page.mouse.click(spot["x"], spot["y"])
        found.append(before())
        page.keyboard.press("ArrowDown")
        page.mouse.click(spot["x"], spot["y"])
        page.keyboard.press("a")
        found.append(before())
        assert found == ["\t- [ ] ", "\t- [ ]", "\t- [ ]", "\t- [ ] a"], found

        # The header, and the row above it.
        open_note(page)
        page.locator(".cm-jd-fold").click()
        seen = page.evaluate(STATE)
        assert seen["parts"] == ["+ List item ▸ 2 checked items"] and not any("tea" in line["text"] for line in seen["lines"]), seen
        assert (seen["text"], seen["told"], seen["focus"]) == (LIST, [{"type": "fold", "id": "n1", "folded": True}], False), seen
        page.locator(".cm-jd-fold").click()
        assert page.evaluate(STATE)["told"][1:] == [{"type": "fold", "id": "n1", "folded": False}]
        page.locator(".cm-jd-add").click()
        seen = page.evaluate(STATE)
        assert (seen["text"], seen["focus"]) == (LIST.replace("cheese\n", "cheese\n- [ ] \n"), True), seen
        open_note(page, folded=["n1"])
        assert page.evaluate(STATE)["parts"] == ["+ List item ▸ 2 checked items"], "not folded as it was left"

        # Alt+arrows, and the settings.
        open_note(page, moveChecked=False)
        assert page.evaluate(STATE)["parts"] == [], "a header without Move checked items to the bottom"
        cheese = row(page, "cheese")
        page.mouse.click(cheese["right"] - 60, (cheese["top"] + cheese["bottom"]) / 2)
        page.keyboard.press("Alt+ArrowUp")
        assert text(page) == "Groceries\n\n- [ ] milk\n- [ ] cheese\n- [ ] bread\n\t- [ ] rye\n- [x] tea\n- [x] jam", text(page)
        open_note(page, lists=False)
        seen = page.evaluate(STATE)
        assert not any(line["grip"] for line in seen["lines"]) and seen["parts"] == [], seen
        open_note(page, read_only=True)
        seen = page.evaluate(STATE)
        assert not any(line["grip"] or line["cross"] for line in seen["lines"]) and seen["parts"] == [], seen
        # One editor shows one note after another, and Joplin says only after the text that it is read-only (a note in the trash).
        page.evaluate("() => setReadOnly(false)")
        seen = page.evaluate(STATE)
        assert sum(1 for line in seen["lines"] if line["grip"]) == 6 and seen["parts"] == ["+ List item ▾ 2 checked items"], seen
        page.evaluate("() => setReadOnly(true)")
        seen = page.evaluate(STATE)
        assert not any(line["grip"] for line in seen["lines"]) and seen["parts"] == [], seen
        open_note(page, dark=True)
        seen = drag(page, "milk", row(page, "cheese")["bottom"] - 4)
        assert seen["carry"]["ground"] == "rgb(29, 32, 36)", (seen["carry"], page.evaluate("() => [editor.dom, editor.scrollDOM].map((one) => getComputedStyle(one).backgroundColor)"))
        assert not page.jd_errors, page.jd_errors

        # The room for the handle is a transparent border, which Windows draws in its high contrast themes: there it has
        # the ground of the page. Anywhere else it stays transparent.
        room = """() => { const probe = document.createElement('i'); probe.style.cssText = 'forced-color-adjust: none; color: Canvas'; document.body.append(probe);
          const seen = { room: getComputedStyle(editor.contentDOM.querySelector(':scope > .cm-line.cm-jd-shift')).borderInlineStartColor, ground: getComputedStyle(probe).color };
          probe.remove(); return seen; }"""
        page.emulate_media(forced_colors="active")
        open_note(page)
        seen = page.evaluate(room)
        assert seen["room"] == seen["ground"], seen
        page.emulate_media(forced_colors="none")
        open_note(page)
        assert page.evaluate(room)["room"] == "rgba(0, 0, 0, 0)", page.evaluate(room)

        # With Joplin's boxes a task line is higher, all of it below the words: the frame of the dragged copy and of the
        # place where it landed has as much room above the box as below it, and the handle in the middle. Issue #77.
        def framed(word):
            return page.evaluate("""(word) => {
              const line = [...editor.contentDOM.querySelectorAll(':scope > .cm-line')].find((one) => one.textContent.includes(word)), rect = (one) => one.getBoundingClientRect();
              const around = (outer, inner) => { if (!outer) return null; const o = rect(outer), box = rect(inner.querySelector('input') ?? inner), grip = inner.querySelector('.cm-jd-grip'), dots = getComputedStyle(grip, '::before');
                return { top: o.top, height: o.height, above: box.top - o.top, below: o.bottom - box.bottom, box: box.top, handle: rect(grip).top + parseFloat(dots.top) + parseFloat(dots.height) / 2 - (o.top + o.bottom) / 2 }; };
              const carry = document.querySelector('.cm-jd-carry');
              return { line: around(line, line), carry: carry && around(carry, carry.querySelector('.cm-line')), frame: around(document.querySelector('.cm-jd-frame'), line) };
            }""", word)

        def centred(seen):
            return abs(seen["above"] - seen["below"]) <= 1 and seen["above"] >= 5 and abs(seen["handle"]) <= 1.5

        open_note(page, joplin_boxes=True)
        # The handle of a ticked task looks like the others, though Joplin dims the rest of its line.
        faint = page.evaluate("""() => Object.fromEntries(['milk', 'tea'].map((word) => {
          const line = [...editor.contentDOM.querySelectorAll(':scope > .cm-line')].find((one) => one.textContent.includes(word));
          let seen = 1; for (let one = line.querySelector('.cm-jd-grip'); one !== editor.dom; one = one.parentElement) seen *= +getComputedStyle(one).opacity;
          return [word, { line: +getComputedStyle(line).opacity, handle: seen }];
        }))""")
        assert faint["tea"]["line"] == 0.69 and abs(faint["tea"]["handle"] - faint["milk"]["handle"]) < 0.01, faint
        page.mouse.move(row(page, "tea")["grip"]["x"], row(page, "tea")["grip"]["y"])
        page.wait_for_timeout(100)
        hover = page.evaluate("() => +getComputedStyle([...editor.contentDOM.querySelectorAll(':scope > .cm-line')].find((one) => one.textContent.includes('tea')).querySelector('.cm-jd-grip')).opacity")
        assert hover == 1, hover
        page.mouse.move(1, 1)
        line = framed("milk")["line"]
        assert line["height"] > 25 and line["below"] - line["above"] > 3, line
        grip = row(page, "milk")["grip"]
        page.mouse.move(grip["x"], grip["y"])
        page.mouse.down()
        page.mouse.move(grip["x"], grip["y"] + 10, steps=4)
        page.wait_for_timeout(150)
        carry = framed("milk")["carry"]
        # It stays where the pointer has it: the box of the copy is 10 px under the box of the line.
        assert centred(carry) and abs(carry["box"] - line["box"] - 10) < 0.5, (carry, line)
        page.mouse.move(grip["x"], row(page, "cheese")["bottom"] - 4, steps=8)
        page.wait_for_timeout(250)
        assert centred(framed("milk")["carry"]), framed("milk")
        page.mouse.up()
        page.wait_for_timeout(250)
        assert text(page) == moved and centred(framed("milk")["frame"]), framed("milk")
        # A note that starts with the list: the frame stays whole at the top of the editor, also with the pointer past it.
        open_note(page, "- [ ] milk\n- [ ] bread\n- [ ] cheese", joplin_boxes=True)
        grip = row(page, "milk")["grip"]
        page.mouse.move(grip["x"], grip["y"])
        page.mouse.down()
        page.mouse.move(grip["x"], grip["y"] - 40, steps=8)
        page.wait_for_timeout(250)
        seen = page.evaluate("() => [document.querySelector('.cm-jd-carry').getBoundingClientRect().top, editor.scrollDOM.getBoundingClientRect().top]")
        page.mouse.up()
        page.wait_for_timeout(250)
        assert seen[0] >= seen[1] - 0.5, seen
        drag(page, "cheese", row(page, "milk")["top"] + 2, release=False)
        page.mouse.up()
        page.wait_for_timeout(250)
        seen = framed("cheese")
        assert text(page) == "- [ ] cheese\n- [ ] milk\n- [ ] bread" and centred(seen["frame"]), seen
        assert seen["frame"]["top"] >= page.evaluate("() => editor.scrollDOM.getBoundingClientRect().top") - 0.5, seen
        # Without Joplin's boxes the lines are as high as before, and the copy as high as its line.
        open_note(page, boxes=False)
        line = framed("milk")["line"]
        grip = row(page, "milk")["grip"]
        page.mouse.move(grip["x"], grip["y"])
        page.mouse.down()
        page.mouse.move(grip["x"], grip["y"] + 10, steps=4)
        page.wait_for_timeout(150)
        carry = framed("milk")["carry"]
        page.mouse.up()
        assert abs(carry["top"] - line["top"] - 10) < 0.5 and abs(carry["height"] - line["height"]) < 0.5, (carry, line)
        assert not page.jd_errors, page.jd_errors

        # A finger: on the handle it takes the item and the keyboard stays away, beside it nothing moves.
        page = start(touch=True)
        open_note(page)
        touch = page.context.new_cdp_session(page)

        def finger(word, to_y, x=None):
            grip = row(page, word)["grip"]
            x = x or grip["x"]
            touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": grip["y"]}]})
            page.wait_for_timeout(700)
            for step in range(1, 9):
                touch.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": grip["y"] + (to_y - grip["y"]) * step / 8}]})
                page.wait_for_timeout(30)
            page.wait_for_timeout(250)
            seen = page.evaluate(STATE)
            touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
            page.wait_for_timeout(250)
            return seen

        grip = row(page, "milk")["grip"]
        assert grip["right"] - grip["left"] >= 28, grip
        seen = finger("milk", row(page, "cheese")["bottom"] - 4)
        assert "milk" in seen["carry"]["text"], seen
        seen = page.evaluate(STATE)
        assert (seen["text"], seen["focus"]) == (moved, False), seen
        open_note(page)
        seen = finger("milk", row(page, "cheese")["bottom"] - 4, x=300)
        assert (seen["carry"], text(page)) == (None, LIST), seen

        # A tap right behind the box, longer than the 50 ms in which CodeMirror still knows it for a tap.
        def tap(word, still):
            spot = behind_box(word)
            touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [spot]})
            page.wait_for_timeout(still)
            touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
            page.wait_for_timeout(200)
            return before(), page.evaluate("() => { const { anchorNode, anchorOffset } = getSelection(); return editor.posAtDOM(anchorNode, anchorOffset) === editor.state.selection.main.head; }")

        open_note(page)
        found = [tap("bread", 20), tap("cheese", 150), tap("cheese", 150), tap("rye", 300)]
        assert found == [("- [ ] ", True)] * 3 + [("\t- [ ] ", True)], found
        # Held for long, Android puts the caret there while the finger is still down, or as it leaves. Edge does not, so here the caret is put there.
        def put():
            page.evaluate("() => { const at = editor.state.doc.toString().indexOf('] milk') + 1; editor.dispatch({ selection: { anchor: at }, userEvent: 'select' }); }")
            return before()

        open_note(page)
        touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [behind_box("milk")]})
        page.wait_for_timeout(600)
        found = [put()]
        page.evaluate("() => editor.dispatch({ selection: { anchor: 0 } })")
        page.wait_for_timeout(600)
        touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        found.append(put())
        assert found == ["- [ ] "] * 2, found
        # A key right after it is a key.
        tap("milk", 150)
        page.keyboard.press("ArrowLeft")
        assert before() == "- [ ]", before()

        # Joplin on a phone: the editor is as high as its text, and the page scrolls. It goes along with a finger at the edge.
        items = [f"- [ ] item {number:02}" for number in range(1, 61)]
        open_note(page, "\n".join(items), high=True)
        page.evaluate("() => scrollTo(0, 0)")

        def edge(word, y, still):
            """Where the page stood, and the words of the copy and its top, after `still` ms with the finger at y; and after the drop."""
            grip = row(page, word)["grip"]
            touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": grip["x"], "y": grip["y"]}]})
            for step in range(1, 6):
                touch.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": grip["x"], "y": grip["y"] + (y - grip["y"]) * step / 5}]})
                page.wait_for_timeout(30)
            page.wait_for_timeout(still)
            seen = page.evaluate("() => { const carry = document.querySelector('.cm-jd-carry'); return { at: scrollY, carry: carry.textContent, top: carry.getBoundingClientRect().top }; }")
            touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
            page.wait_for_timeout(400)
            return seen, page.evaluate("() => scrollY")

        seen, after = edge("item 02", 250, 300)
        assert (seen["at"], after) == (0, 0), (seen, after)
        page.evaluate("(text) => editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: text } })", "\n".join(items))
        seen, after = edge("item 02", 485, 600)
        assert seen["at"] > 200 and "item 02" in seen["carry"] and 420 < seen["top"] < 500, seen
        assert abs(after - seen["at"]) < 40, (seen, after)
        place = text(page).split("\n").index("- [ ] item 02")
        assert place > 25 and sorted(text(page).split("\n")) == items, (place, text(page))
        seen, up = edge("item 02", 15, 250)
        assert up < after - 60 and -20 < seen["top"] < 60, (seen, after, up)
        assert text(page).split("\n").index("- [ ] item 02") < place - 10, text(page)
        assert not page.jd_errors, page.jd_errors
        browser.close()
    print("The checklists in Joplin's editor work")


if __name__ == "__main__":
    main()
