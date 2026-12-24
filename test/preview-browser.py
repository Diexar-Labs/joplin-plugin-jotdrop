"""Run after npm run build: python test/preview-browser.py. Synthetic Joplin bridge only."""
import json
import mimetypes
import tempfile
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def main():
    bodies = {f"n{count}": "\n".join(f"- [ ] task {i + 1}" for i in range(count)) or "Plain text" for count in [0, 1, 5, 6, 10, 11, 12, 100]}
    bodies["checked"] = "\n".join(f"- [{'x' if i % 2 else ' '}] chk {i + 1}" for i in range(15))
    bodies["mixed"] = "Some tips first.\n\n- [ ] MA\n- [x] MB"
    bodies["todo"] = "To-do body"
    bodies["tagged"] = "- [ ] milk\n- [ ] bread\n\n#groceries"
    bodies["article"] = "Long article sentence. " * 300 + "\n- [ ] A\n- [x] B\n- [ ] C"
    bodies["mixedTaskMore"] = "Intro\n" + "\n".join(f"- [ ] open {i}" for i in range(12))
    bodies["mixedTaskChecked"] = "Intro\n" + "\n".join(f"- [ ] open {i}" for i in range(10)) + "\n" + "\n".join(f"- [x] done {i}" for i in range(3))
    bodies["mixedTaskBoth"] = bodies["mixedTaskMore"] + "\n- [x] done 1\n- [x] done 2"
    bodies["mixedTextEnd"] = "\n".join(f"- [ ] open {i}" for i in range(10)) + "\nLast text line\n- [ ] hidden open\n- [x] hidden done"
    bodies["photo"] = ""
    # #54 (plan lagere kaarten): a table as the first block, text under it; and 30 short lines (#41: "…" behind the last).
    bodies["table54"] = "| Feature | Description | Default | Note |\n|---|---|---|---|\n" + "\n".join(f"| Row {i} | Some text | Off | d |" for i in range(11)) + "\n\nText under the table.\nSecond line under it."
    bodies["shortoverflow"] = "\n".join(f"Line {i + 1}" for i in range(30))
    bodies["tablelate"] = "\n".join(f"Before {i + 1}" for i in range(7)) + "\n\n" + bodies["table54"].split("\n\n")[0]
    bodies["levels"] = "Intro\n- [ ] top\n\t- [ ] sub\n\t\t- [ ] deep\n\t\t\t- [ ] deeper\n- bullet"
    bodies["moving"] = "Before:\n- [ ] one\n- [ ] two\n- [x] done"
    # Attached files other than photos and sounds: up to three chips with name and size, then "+ N files".
    bodies["files"] = "Quote for the roof"
    bodies["onefile"] = ""
    bodies["wrapped"] = "A paragraph that wraps on the card. " * 40
    # A Markdown table is a small real table: 3 columns, the header and 3 rows, the rest in words; never a checklist.
    bodies["table"] = "Prices\n\n| Item | Price | Shop | Day | Note |\n|:--|--:|:-:|---|---|\n| **Tea** | 3 | [Bar](https://x.example) | Mon | a |\n| Milk \\| oat | 2 |\n| Jam | 4 | Shop | Tue | b |\n| Rice | 1 | Shop | Wed | c |\n\n- [ ] pay"
    pdf = {"id": "f" * 32, "name": "Offer for the new roof with a very long file name.pdf", "kind": "pdf", "size": 2 * 1048576 + 5}
    files = {"files": [pdf, {"id": "1" * 32, "name": "budget.xlsx", "kind": "file", "size": 3000}, {"id": "2" * 32, "name": "walk.mp4", "kind": "video", "size": 0},
                       {"id": "3" * 32, "name": "a.zip", "kind": "file", "size": 1}, {"id": "4" * 32, "name": "b.txt", "kind": "file", "size": 1}],
             "onefile": [{"id": "5" * 32, "name": "scan.pdf", "kind": "pdf", "size": 40000}],
             "n5": [pdf], "n6": [pdf], "wrapped": [pdf]}
    cards = [{"id": key, "title": key, "color": "default", "tags": [], "pinned": False, "archived": False, "updated": 1, "rank": 1000 - i, "folderId": "f", "isTodo": key == "todo", "done": False} for i, key in enumerate(bodies)]
    next(card for card in cards if card["id"] == "photo")["title"] = ""
    bridge = """
      window.data = DATA; window.bodies = BODIES; window.messages = [];
      const preview = id => ({id, body:bodies[id], updated:data.cards.find(c=>c.id===id).updated, files:FILES[id]||[],
        image:id==='photo' ? {id:'photo-image', url:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'} : null});
      window.webviewApi = {
        onMessage(cb) { window.changed = () => cb({message:{type:'changed'}}); },
        async postMessage(m) {
          messages.push(m);
          if (m.type === 'load') return data;
          if (m.type === 'previews') return m.ids.map(preview);
          if (m.type === 'search') return data.cards.filter(c=>bodies[c.id].includes(m.text)).map(c=>c.id);
          if (m.type === 'toggleTask') {
            const lines = bodies[m.id].split('\\n');
            lines[m.line] = lines[m.line].replace(/\\[[ xX]\\]/, m.checked ? '[x]' : '[ ]');
            let line = m.line;
            // With "Move checked items to the bottom" on, a ticked task goes under the last open one (flat lists only here).
            if (window.moveChecked && m.checked) {
              let last = -1;
              lines.forEach((text, i) => { if (i > m.line && /^- \\[ \\] /.test(text)) last = i; });
              if (last > m.line) { lines.splice(last, 0, ...lines.splice(m.line, 1)); line = last; }
            }
            bodies[m.id] = lines.join('\\n');
            const c = data.cards.find(c=>c.id===m.id); c.updated++;
            return {card: {...c, preview:preview(c.id)}, line};
          }
          return {};
        }
      };
    """.replace("DATA", json.dumps({"locale": "en", "platform": "desktop", "cards": cards, "folders": [{"id": "f", "title": "Synthetic"}], "boardFolder": "f"})).replace("BODIES", json.dumps(bodies)).replace("FILES", json.dumps(files))
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge")
        page = browser.new_page(viewport={"width": 1200, "height": 1000})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))

        def serve(route):
            path = urlparse(route.request.url).path
            if path == "/":
                route.fulfill(content_type="text/html; charset=utf-8", body='<html><head><meta charset="utf-8"><link rel="stylesheet" href="/dist/board.css"></head><body><div id="jotdrop-root"></div><script src="/dist/board.js"></script></body></html>')
            else:
                file = (ROOT / path.lstrip("/")).resolve()
                assert file.is_relative_to(ROOT)
                route.fulfill(path=str(file), content_type=(mimetypes.guess_type(str(file))[0] or "application/octet-stream") + "; charset=utf-8")

        page.route("http://jotdrop.test/**", serve)
        page.add_init_script(bridge)
        page.goto("http://jotdrop.test/", wait_until="networkidle")
        page.locator('.note-preview[data-visible-tasks="10"]').first.wait_for()

        def state(card):
            preview = card.locator(".note-preview")
            return {k: preview.get_attribute(f"data-{k}") for k in ["mode", "visible-tasks", "hidden-tasks", "checked-tasks"]}

        # #41 (plan lagere kaarten): no button on a card; when there is more, one small line says so.
        def sign(card):
            line = card.locator(".compact-preview-controls")
            return None if line.count() == 0 or line.evaluate("el=>el.hidden") else line.text_content()

        def no_buttons(card):
            return card.locator(".compact-preview-controls button, [data-preview-action]").count() == 0

        def card_rows(card):
            return card.locator(".note-preview > *").evaluate_all("els=>els.map(el=>el.textContent)")

        # Like Keep: up to 10 open tasks at once, no More/Less, the rest counted in one small line: "+N more".
        for count in [1, 5, 6, 10, 11, 12, 100]:
            card = page.locator(f'[data-id="n{count}"]')
            assert state(card) == {"mode": "checklist", "visible-tasks": str(min(10, count)), "hidden-tasks": str(max(0, count - 10)), "checked-tasks": "0"}, (count, state(card))
            assert no_buttons(card), count
            assert sign(card) == (f"+{count - 10} more" if count > 10 else None), (count, sign(card))
        assert state(page.locator('[data-id="n0"]'))["mode"] == "text"
        unchecked = page.locator('[data-id="n1"]').get_by_role("checkbox", name="task 1")
        assert unchecked.locator('svg[aria-hidden="true"] rect').count() == 1
        assert unchecked.locator('svg rect').get_attribute('stroke-width') == '1.5'
        assert unchecked.locator('svg rect').get_attribute('rx') is None
        assert unchecked.locator('svg rect').get_attribute('shape-rendering') is None
        assert unchecked.locator('svg rect').get_attribute('x') == '3.75'
        assert unchecked.locator('svg rect').get_attribute('y') == '3.75'
        assert unchecked.locator('svg rect').get_attribute('width') == '16.5'
        assert unchecked.locator('svg rect').get_attribute('height') == '16.5'
        assert unchecked.locator('svg rect').get_attribute('stroke') == 'currentColor'
        for theme in ('light', 'dark'):
            page.locator(':root').evaluate("(el, theme) => el.setAttribute('data-theme', theme)", theme)
            colors = unchecked.evaluate("el => ({box: getComputedStyle(el).color, card: getComputedStyle(el.closest('.note-card')).color})")
            assert colors['box'] == colors['card'], (theme, colors)
        page.locator(':root').evaluate("el => el.setAttribute('data-theme', 'light')")
        assert unchecked.locator('svg path').count() == 0 and unchecked.text_content() == ""
        assert unchecked.evaluate("el => ({button: el.getBoundingClientRect().width, icon: el.querySelector('svg').getBoundingClientRect().width})") == {"button": 26, "icon": 16}
        todo = page.locator('[data-id="todo"]').get_by_role("checkbox", name="Mark to-do as done")
        assert todo.locator('svg rect').count() == 1 and todo.locator('svg path').count() == 0
        # Ticking task 10 changes line 10; after a moment it joins the count ("+2 more (1 checked)") and task 11 moves up.
        card = page.locator('[data-id="n12"]')
        card.get_by_role("checkbox", name="task 10", exact=True).click()
        page.wait_for_function("id => messages.some(m=>m.type==='toggleTask'&&m.id===id&&m.line===9&&m.checked)", arg="n12")
        page.wait_for_timeout(700)
        assert state(card) == {"mode": "checklist", "visible-tasks": "10", "hidden-tasks": "1", "checked-tasks": "1"}, state(card)
        assert sign(card) == "+2 more (1 checked)" and no_buttons(card), sign(card)
        # The line is part of the card: a tap on it opens the note.
        before = page.evaluate("messages.length")
        card.locator(".compact-preview-controls").click()
        page.wait_for_function("([n, id]) => messages.slice(n).some(m=>m.type==='open'&&m.id===id)", arg=[before, "n12"])
        assert card.get_by_role("checkbox", name="task 11", exact=True).count() == 1
        checked = page.locator('[data-id="checked"]')
        assert state(checked) == {"mode": "checklist", "visible-tasks": "8", "hidden-tasks": "0", "checked-tasks": "7"}, state(checked)
        assert sign(checked) == "+7 checked items" and no_buttons(checked), sign(checked)
        look = checked.locator(".compact-preview-controls").evaluate("el=>{const s=getComputedStyle(el);return {align:s.textAlign,pad:s.paddingTop,gap:Math.round(el.getBoundingClientRect().top-el.previousElementSibling.getBoundingClientRect().bottom),color:s.color,text:getComputedStyle(el.previousElementSibling).color}}")
        assert look["align"] == "right" and look["pad"] == "6px" and look["gap"] == 0 and look["color"] != look["text"], look
        assert checked.get_by_role("checkbox", checked=True).count() == 0
        # Tasks and other text make a mixed card (JotDrop design kaarten-en-lijsten, part 5; like Joplin's welcome
        # note "4. Tips"): the note's own order, real boxes, a ticked task struck through in its place.
        mixed = page.locator('[data-id="mixed"]')
        assert state(mixed) == {"mode": "mixed", "visible-tasks": "2", "hidden-tasks": "0", "checked-tasks": "0"}, state(mixed)
        assert mixed.get_by_role("checkbox").count() == 2 and mixed.get_by_role("checkbox", name="MB").get_attribute("aria-checked") == "true"
        assert mixed.get_by_role("checkbox", name="MB").locator('svg path').count() == 1
        assert mixed.get_by_role("checkbox", name="MA").text_content() == ""
        # Levels: 3 on the card, deeper items stay on the third; a bullet shows as •.
        levels = page.locator('[data-id="levels"]')
        classes = levels.locator(".note-preview > *").evaluate_all("els=>els.map(el=>[...el.classList].filter(c=>c.startsWith('jd-level-')).join(''))")
        assert classes == ["", "", "jd-level-1", "jd-level-2", "jd-level-2", ""], classes
        assert levels.locator(".note-preview > *").nth(5).text_content() == "• bullet"
        # "Move checked items to the bottom": the task is struck through in its own place first, then the card shows
        # the new order; the line the plugin reports is the one the stroke follows.
        page.evaluate("window.moveChecked = true")
        moving = page.locator('[data-id="moving"]')
        rows = lambda: moving.locator(".note-preview > *").evaluate_all("els=>els.map(el=>el.textContent.trim())")
        moving.get_by_role("checkbox", name="one", exact=True).click()
        page.wait_for_function("id => messages.some(m=>m.type==='toggleTask'&&m.id===id&&m.line===1&&m.checked)", arg="moving")
        page.wait_for_timeout(100)
        assert rows() == ["Before:", "one", "two", "done"], rows()
        assert "is-done" in moving.locator(".jd-task").first.get_attribute("class")
        assert moving.locator(".jd-task").first.locator('svg path').count() == 1
        page.wait_for_timeout(600)
        assert rows() == ["Before:", "two", "one", "done"], rows()
        assert page.evaluate("bodies.moving") == "Before:\n- [ ] two\n- [x] one\n- [x] done"
        page.evaluate("window.moveChecked = false")
        tagged = page.locator('[data-id="tagged"]')
        assert state(tagged)["mode"] == "checklist" and tagged.get_by_role("checkbox").count() == 2, state(tagged)
        article = page.locator('[data-id="article"]')
        # Text at the visible end gets an inline ellipsis, including when hidden tasks have a count.
        assert state(article) == {"mode": "mixed", "visible-tasks": "0", "hidden-tasks": "2", "checked-tasks": "1"}, state(article)
        assert article.get_by_role("checkbox").count() == 0
        assert sign(article) is None and no_buttons(article), sign(article)
        text_end = page.locator('[data-id="mixedTextEnd"]')
        assert state(text_end) == {"mode": "mixed", "visible-tasks": "10", "hidden-tasks": "1", "checked-tasks": "1"}, state(text_end)
        assert card_rows(text_end)[-1] == "Last text line…" and sign(text_end) is None, (card_rows(text_end), sign(text_end))
        # A task at the visible end puts the appropriate count on a separate line.
        for key, hidden, checked_count, expected in [("mixedTaskMore", "2", "0", "+2 more"), ("mixedTaskChecked", "0", "3", "+3 checked items"), ("mixedTaskBoth", "2", "2", "+4 more (2 checked)")]:
            item = page.locator(f'[data-id="{key}"]')
            assert state(item) == {"mode": "mixed", "visible-tasks": "10", "hidden-tasks": hidden, "checked-tasks": checked_count}, (key, state(item))
            assert item.locator(".note-preview > *").last.get_attribute("class").startswith("jd-task") and sign(item) == expected, (key, card_rows(item), sign(item))
        # Text that does not fit ends in "…" behind its last line, also a short line; no other sign.
        short = page.locator('[data-id="shortoverflow"]')
        shown = card_rows(short)
        assert 3 < len(shown) < 30 and shown[-1] == f"Line {len(shown)}…" and sign(short) is None and no_buttons(short), shown
        # #54: the table first, whole, and the text under it; the same in a low window as in a tall one.
        table54 = page.locator('[data-id="table54"]')
        tall = card_rows(table54)
        assert table54.locator(".jd-card-table").count() == 1 and tall[-1] == "Second line under it." and sign(table54) is None, tall
        page.set_viewport_size({"width": 844, "height": 300})
        page.wait_for_timeout(300)
        assert card_rows(table54) == tall and sign(table54) is None, card_rows(table54)
        page.set_viewport_size({"width": 1200, "height": 1000})
        intro = article.locator(".note-preview").text_content()
        assert intro.startswith("Long article sentence.") and intro.endswith("…"), intro[-60:]
        # A table further down that does not fit goes whole, and a line with only "…" says so (plan R4).
        late = page.locator('[data-id="tablelate"]')
        assert late.locator(".jd-card-table").count() == 0 and card_rows(late)[-1] == "Before 7" and sign(late) == "…", (card_rows(late), sign(late))
        chips = page.locator('[data-id="files"] .file-chip')
        assert chips.count() == 3, chips.count()
        assert chips.nth(0).get_attribute("aria-label") == f"Open {pdf['name']}, 2.0 MiB", chips.nth(0).get_attribute("aria-label")
        assert chips.nth(0).locator(".file-chip-size").text_content() == "· 2.0 MiB"
        assert chips.nth(1).locator(".file-chip-size").text_content() == "· 3 KiB"
        assert chips.nth(2).locator(".file-chip-size").count() == 0 and chips.nth(2).get_attribute("aria-label") == "Open walk.mp4"
        assert all(chips.nth(i).locator("svg").count() == 1 for i in range(3))
        # A long name is cut off with an ellipsis inside the card, the size stays visible.
        box = chips.nth(0).evaluate("el=>({cut:el.querySelector('.file-chip-name').scrollWidth>el.querySelector('.file-chip-name').clientWidth, inside:el.closest('.note-card').getBoundingClientRect().right-el.getBoundingClientRect().right})")
        assert box["cut"] and box["inside"] >= 0, box
        assert page.locator('[data-id="files"] .file-more').text_content() == "+ 2 files"
        before = page.evaluate("messages.length")
        chips.nth(0).click()
        page.wait_for_function("id => messages.some(m=>m.type==='openFile'&&m.id===id)", arg=pdf["id"])
        assert not page.evaluate("n => messages.slice(n).some(m=>m.type==='open')", before)
        page.locator('[data-id="files"] .file-more').click()
        page.wait_for_function("n => messages.slice(n).some(m=>m.type==='open'&&m.id==='files')", arg=before)
        table = page.locator('[data-id="table"]')
        assert state(table)["mode"] == "mixed" and table.get_by_role("checkbox", name="pay").count() == 1, state(table)
        assert table.locator(".jd-card-table thead th").all_text_contents() == ["Item", "Price", "Shop"]
        assert table.locator(".jd-card-table tbody tr").count() == 3
        assert table.locator(".jd-card-table tbody tr").nth(0).locator("td").all_text_contents() == ["Tea", "3", "Bar"]
        assert table.locator(".jd-card-table tbody tr").nth(1).locator("td").all_text_contents() == ["Milk | oat", "2", ""]
        assert table.locator(".jd-card-table thead th").nth(1).get_attribute("class") == "jd-align-right"
        assert table.locator(".jd-table-more").text_content() == "+2 columns · +1 row"
        fit = table.locator(".jd-card-table").evaluate("el=>({box:el.clientWidth,scroll:el.scrollWidth})")
        assert fit["scroll"] <= fit["box"] + 1, fit
        one = page.locator('[data-id="onefile"]')
        assert one.locator(".file-chip").count() == 1 and one.locator(".file-more").count() == 0 and one.locator(".jd-muted").count() == 0
        shots = Path(tempfile.gettempdir()) / "kilo" / "compact-card-checks"
        shots.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(shots / "joplin-desktop.png"), full_page=True)
        task_font = {}
        for width, height, size in [(390, 844, "15px"), (1200, 900, "30px"), (844, 390, "15px")]:
            page.set_viewport_size({"width": width, "height": height})
            # The preview is sized in rem, so larger text means a larger root font.
            # A zoom or font change resizes the window in Joplin; headless Edge after a screenshot only delivers that event.
            page.locator("html").evaluate("(el,size)=>{el.style.fontSize=size;dispatchEvent(new Event('resize'))}", size)
            page.wait_for_timeout(300)
            measured = page.locator(".note-preview .jd-task").first.evaluate("el=>parseFloat(getComputedStyle(el).fontSize)")
            task_font.setdefault(size, measured)
            assert abs(measured - task_font[size]) < .01, (size, measured, task_font)
            if "15px" in task_font and "30px" in task_font:
                assert abs(task_font["30px"] / task_font["15px"] - 2) < .01, task_font
            for card in page.locator(".note-card:has(.note-preview)").all():
                sizes = card.locator(".note-preview").evaluate("el=>({h:el.offsetHeight,cap:parseFloat(el.style.maxHeight),rows:[...el.querySelectorAll('.jd-task')].map(r=>r.getBoundingClientRect().bottom-el.getBoundingClientRect().bottom)})")
                assert sizes["h"] <= sizes["cap"] + 1, sizes
                assert all(bottom <= 1 for bottom in sizes["rows"]), sizes
            if width == 390:
                page.screenshot(path=str(shots / "joplin-mobile.png"), full_page=True)
        page.set_viewport_size({"width": 1200, "height": 1000})
        page.locator("html").evaluate("el=>{el.style.fontSize='15px';dispatchEvent(new Event('resize'))}")
        page.evaluate("""() => {
          data.showCardDetails = false;
          data.cards.find(card => card.id === 'n5').tags = ['ordinary', 'Paper drawer'];
          bodies.onefile = 'https://example.com';
          data.cards.find(card => card.id === 'onefile').updated++;
          window.changed();
        }""")
        page.wait_for_function("() => document.querySelector('[data-id=n6] .jd-files')?.hidden")
        assert page.locator('[data-id="n5"] .file-chip').is_visible()
        assert not page.locator('[data-id="n6"] .file-chip').is_visible()
        assert not page.locator('[data-id="wrapped"] .file-chip').is_visible()
        assert page.locator('[data-id="onefile"] .file-chip').is_visible()
        assert not page.locator('[data-id="n5"] .jd-tagchip:not(.jd-drawerchip)').count()
        assert not page.locator('[data-id="onefile"] .link-chip').count()
        assert page.locator('[data-id="n5"] .jd-drawerchip').is_visible()
        photo = page.locator('[data-id="photo"]')
        assert photo.locator(".card-cover").count() == 1 and "has-cover" in photo.get_attribute("class")
        page.evaluate("() => { data.showCardImages = false; window.changed(); }")
        page.wait_for_function("() => !document.querySelector('[data-id=photo] .card-cover')")
        assert "has-cover" not in photo.get_attribute("class") and "jd-untitled" in photo.get_attribute("class")
        assert photo.locator(".jd-muted").all_inner_texts() == ["Image"], "a note with only a photo is not an empty note"
        page.evaluate("() => { data.showCardImages = true; window.changed(); }")
        page.wait_for_function("() => !!document.querySelector('[data-id=photo] .card-cover')")
        assert "has-cover" in photo.get_attribute("class") and photo.locator(".jd-muted").count() == 0

        # When the last visible task folds into the checked summary, the card becomes shorter.
        # The viewport stays put on both the document scroller and the desktop board scroller.
        for platform in ("mobile", "desktop"):
            folded = browser.new_page(viewport={"width": 390, "height": 400})
            folded.on("pageerror", lambda error: errors.append(str(error)))
            folded.route("http://jotdrop.test/**", serve)
            folded.add_init_script(bridge.replace('"platform": "desktop"', f'"platform": "{platform}"') + """
              window.data.cards = data.cards.filter(c => c.id === 'n10');
              window.bodies.n10 = '- [x] done\\n' + Array.from({length: 7}, (_, i) => `- [ ] task ${i + 1}`).join('\\n');
              const post = webviewApi.postMessage;
              webviewApi.postMessage = async message => {
                const result = await post(message);
                if (message.type === 'toggleTask') setTimeout(changed, 10);
                return result;
              };
            """)
            folded.goto("http://jotdrop.test/", wait_until="networkidle")
            card = folded.locator('[data-id="n10"]')
            card.locator('.jd-task').first.wait_for()
            before_height = card.evaluate("el => el.getBoundingClientRect().height")
            before_y = folded.evaluate("""platform => {
              const scroller = platform === 'desktop' ? document.getElementById('jotdrop-root') : document.scrollingElement;
              scroller.scrollTop = scroller.scrollHeight;
              return scroller.scrollTop;
            }""", platform)
            assert before_y > 40, (platform, before_y)
            folded.get_by_role("checkbox", name="task 1", exact=True).evaluate("el => el.click()")
            folded.wait_for_function("document.querySelector('[data-id=\"n10\"] .note-preview')?.dataset.checkedTasks === '2'")
            after_height = card.evaluate("el => el.getBoundingClientRect().height")
            after_y = folded.evaluate("platform => (platform === 'desktop' ? document.getElementById('jotdrop-root') : document.scrollingElement).scrollTop", platform)
            assert after_height < before_height - 10, (platform, before_height, after_height)
            assert abs(after_y - before_y) < 2, (platform, before_y, after_y)
            folded.close()

        # A long card can keep exactly the same height as the next hidden task fills the row.
        # Simulate WebView losing its scroll position when that card is replaced after a tick.
        for platform in ("mobile", "desktop"):
            tall = browser.new_page(viewport={"width": 390, "height": 400})
            tall.on("pageerror", lambda error: errors.append(str(error)))
            tall.route("http://jotdrop.test/**", serve)
            tall.add_init_script(bridge.replace('"platform": "desktop"', f'"platform": "{platform}"') + """
              window.data.cards = data.cards.filter(c => c.id === 'n10');
              window.bodies.n10 = '- [x] done\\n' + Array.from({length: 21}, (_, i) => `- [ ] task ${i + 1}`).join('\\n');
              window.moveChecked = true;
              const post = webviewApi.postMessage;
              webviewApi.postMessage = async message => {
                const result = await post(message);
                if (message.type === 'toggleTask') {
                  setTimeout(() => { (data.platform === 'desktop' ? document.getElementById('jotdrop-root') : document.scrollingElement).scrollTop = 0; }, 5);
                  setTimeout(changed, 10);
                }
                return result;
              };
              const replaceWith = Element.prototype.replaceWith;
              Element.prototype.replaceWith = function (...nodes) {
                const checklist = this.matches('.note-card[data-id="n10"]');
                const result = replaceWith.apply(this, nodes);
                if (checklist) (data.platform === 'desktop' ? document.getElementById('jotdrop-root') : document.scrollingElement).scrollTop = 0;
                return result;
              };
            """)
            tall.goto("http://jotdrop.test/", wait_until="networkidle")
            card = tall.locator('[data-id="n10"]')
            card.locator('.jd-task').first.wait_for()
            before_height = card.evaluate("el => el.getBoundingClientRect().height")
            before_y = tall.evaluate("""platform => {
              const scroller = platform === 'desktop' ? document.getElementById('jotdrop-root') : document.scrollingElement;
              scroller.scrollTop = scroller.scrollHeight;
              return scroller.scrollTop;
            }""", platform)
            assert before_y > 40, (platform, before_y)
            card.locator('.jd-check').evaluate_all("els => els.find(el => el.getBoundingClientRect().top > 20 && el.getBoundingClientRect().bottom < innerHeight - 20).click()")
            tall.wait_for_timeout(100)
            during_y = tall.evaluate("platform => (platform === 'desktop' ? document.getElementById('jotdrop-root') : document.scrollingElement).scrollTop", platform)
            assert abs(during_y - before_y) < 2, (platform, before_y, during_y)
            tall.wait_for_function("document.querySelector('[data-id=\"n10\"] .note-preview')?.dataset.checkedTasks === '2'")
            after_height = card.evaluate("el => el.getBoundingClientRect().height")
            after_y = tall.evaluate("platform => (platform === 'desktop' ? document.getElementById('jotdrop-root') : document.scrollingElement).scrollTop", platform)
            assert abs(after_height - before_height) < 2, (platform, before_height, after_height)
            assert abs(after_y - before_y) < 2, (platform, before_y, after_y)
            tall.close()
        assert not errors, errors
        print("Joplin synthetic board (Keep model): 0/1/5/10/11/12/100, source line 10 then folded, checked folded, mixed with boxes, levels, move checked, tag line, article, file chips, table, resize and large text PASS")
        browser.close()


if __name__ == "__main__":
    main()
