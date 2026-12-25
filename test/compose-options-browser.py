"""Run after npm run build: python test/compose-options-browser.py. Synthetic Joplin bridge only.

A note in "Take a note" can have everything a note has that is already there (Eric, 24 Dec): formatting and checklists,
files and a drawing on a computer, and color, pin, reminder, paper drawer and tags. No note or file is made before Close."""
import json
import mimetypes
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SANDBOX = "allow-scripts allow-modals allow-popups allow-popups-to-escape-sandbox"
BRIDGE = """
  window.data = DATA; window.messages = []; window.answers = {};
  window.webviewApi = { onMessage(cb) {}, async postMessage(m) {
    window.messages.push(JSON.parse(JSON.stringify(m)));
    if (window.answers[m.type]) return window.answers[m.type];
    if (m.type === 'load') return data;
    if (m.type === 'previews') return m.ids.map(id => ({id, body: 'sdf', updated: 1, files: [], image: null}));
    if (m.type === 'pickFiles') return [{id: '1', name: 'Offer [kitchen].pdf', size: 2048}, {id: '2', name: 'photo.jpg', size: 10}];
    if (m.type === 'newDrawer') return 'paper drawer/' + m.name.toLowerCase();
    if (m.type === 'create') return {id: 'n' + messages.length, title: m.title, color: 'default', tags: [], pinned: false, archived: false, updated: 2,
      rank: 2000, folderId: 'h', partly: false, preview: {id: 'n' + messages.length, body: m.body, updated: 2, files: [], image: null}};
    return {};
  } };
"""
BOARD = ('<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
         '<link rel="stylesheet" href="http://jotdrop.test/dist/board.css"></head><body><div id="jotdrop-root"></div>'
         '<script src="http://jotdrop.test/dist/board.js"></script></body></html>')


def main():
    def serve(route):
        path = urlparse(route.request.url).path
        if path == "/framed":
            route.fulfill(content_type="text/html; charset=utf-8", body=f'<meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0"><iframe sandbox="{SANDBOX}" src="/" style="border:0;width:100vw;height:100vh"></iframe>')
        elif path == "/":
            route.fulfill(content_type="text/html; charset=utf-8", body=BOARD)
        else:
            file = (ROOT / path.lstrip("/")).resolve()
            assert file.is_relative_to(ROOT)
            route.fulfill(path=str(file), content_type=(mimetypes.guess_type(str(file))[0] or "application/octet-stream") + "; charset=utf-8")

    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge")
        errors = []

        def start(platform="desktop", locale="en", path="/", **options):
            data = {"locale": locale, "platform": platform, "cards": [{"id": "n1", "title": "sdf", "color": "default", "tags": [], "pinned": False, "archived": False, "updated": 1, "rank": 1000, "folderId": "h"}],
                    "folders": [{"id": "h", "title": "JotDrop"}], "boardFolder": "h", "drawers": ["paper drawer/work"], "scroll": None, "view": None}
            page = browser.new_context(**{"viewport": {"width": 1100, "height": 800}, **options}).new_page()
            page.set_default_timeout(5000)
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.route("http://jotdrop.test/**", serve)
            page.add_init_script(BRIDGE.replace("DATA", json.dumps(data)))
            page.goto(f"http://jotdrop.test{path}", wait_until="networkidle")
            board = page.frames[1] if path == "/framed" else page
            board.locator(".note-card").first.wait_for()
            return page, board

        page, board = start()
        body, close = board.locator(".jd-c-body"), board.locator(".jd-c-save")
        text = lambda: body.input_value()
        button = lambda name: board.locator(".jd-compose").get_by_role("button", name=name, exact=True)
        option = lambda word: board.locator(".jd-c-option", has_text=word)
        sent = lambda kind: [m for m in board.evaluate("() => window.messages") if m["type"] == kind]
        is_open = lambda: board.evaluate("() => document.querySelector('.jd-compose').classList.contains('is-open')")

        # The closed box is one line as before; open it has the buttons.
        assert not board.locator(".jd-c-formats").is_visible() and not board.locator(".jd-c-options").is_visible()
        body.click()
        assert board.locator(".jd-c-options").inner_text().split("\n") == ["Attach file", "Drawing", "Color", "Pin", "Remind me", "Paper drawer", "Tags"], board.locator(".jd-c-options").inner_text()

        # A checklist: one press makes the box, Enter goes on with it, Tab goes a level down, an empty item ends it.
        button("Checklist").click()
        page.keyboard.type("milk")
        page.keyboard.press("Enter")
        page.keyboard.type("bread")
        page.keyboard.press("Enter")
        page.keyboard.press("Tab")
        page.keyboard.type("rye")
        assert text() == "- [ ] milk\n- [ ] bread\n\t- [ ] rye" or text() == "- [ ] milk\n- [ ] bread\n    - [ ] rye", repr(text())
        assert button("Checklist").get_attribute("aria-pressed") == "true"
        page.keyboard.press("Shift+Tab")
        assert text() == "- [ ] milk\n- [ ] bread\n- [ ] rye", repr(text())
        page.keyboard.press("Enter")
        page.keyboard.press("Enter")
        page.keyboard.type("Then home")
        assert text().startswith("- [ ] milk\n- [ ] bread\n- [ ] rye\n") and text().endswith("Then home") and text().count("- [ ]") == 3, repr(text())
        assert button("Checklist").get_attribute("aria-pressed") == "false"
        # The browser's own undo takes a button's work back.
        body.fill("one")
        body.press("Control+a")
        button("Bulleted list").click()
        assert text() == "- one", repr(text())
        page.keyboard.press("Control+z")
        assert text() == "one", repr(text())

        # The other formats, on the chosen words; the choice stays.
        for name, want in [("Bold", "**one**"), ("Italic", "*one*"), ("Heading", "## one"), ("Numbered list", "1. one")]:
            body.fill("one")
            body.press("Control+a")
            button(name).click()
            assert text() == want, (name, text())
        for name, want in [("Highlight", "==one=="), ("Strikethrough", "~~one~~"), ("Quote", "> one"), ("Code", "`one`")]:
            body.fill("one")
            body.press("Control+a")
            button("More formatting").click()
            board.get_by_role("menuitem", name=name).click()
            assert text() == want, (name, text())
        body.fill("one")
        body.press("Control+a")
        page.keyboard.press("Control+b")
        assert text() == "**one**", text()
        # A link on the chosen words, and an address on its own.
        for chosen, want in [(True, "[one](https://example.com/a%28b%29)"), (False, "onehttps://example.com/a%28b%29")]:
            body.fill("one")
            if chosen:
                body.press("Control+a")
            button("Insert link").click()
            board.get_by_label("Web address").fill("example.com/a(b)")
            page.keyboard.press("Enter")
            assert text() == want, text()
        assert not sent("create"), "something was saved before Close"

        # Everything that can be chosen, in words on the buttons.
        body.fill("Ask for a price")
        option("Attach file").click()
        board.locator(".jd-compose .file-chip").nth(1).wait_for()
        assert board.locator(".jd-compose .file-chip-name").all_inner_texts() == ["Offer [kitchen].pdf", "photo.jpg"]
        button("Remove photo.jpg").click()
        assert board.locator(".jd-compose .file-chip-name").all_inner_texts() == ["Offer [kitchen].pdf"]
        option("Color").click()
        board.get_by_role("menuitemradio", name="Yellow").click()
        ground = board.evaluate("() => [getComputedStyle(document.querySelector('.jd-compose')).backgroundColor, getComputedStyle(document.body).backgroundColor]")
        assert ground[0] == "rgb(255, 244, 202)", ground
        option("Pin").click()
        option("Remind me").click()
        board.get_by_role("menuitem", name="Next week").click()
        assert not option("Remind me").count(), "the reminder does not show"
        option("Tags").click()
        board.get_by_label("Tags, with a comma between them").fill("Home, kitchen , home,")
        page.keyboard.press("Enter")
        # The paper drawer's warning, a week before, takes the place of the reminder.
        option("Paper drawer").click()
        board.get_by_label("Drawer", exact=True).select_option("paper drawer/work")
        board.get_by_label("Expires on").fill("2030-05-01")
        board.get_by_role("menuitem", name="Save").click()
        words = board.locator(".jd-c-options").inner_text().split("\n")
        assert words == ["Attach file", "Drawing", "✓ Color: Yellow", "✓ Pinned", "✓ Wed, Apr 24, 2030, 09:00 AM", "✓ Work · Expires 1 May 2030", "✓ Tags: home, kitchen"], words
        assert text() == "Ask for a price", text()
        close.dblclick()
        page.wait_for_timeout(300)
        made = sent("create")
        assert len(made) == 1, f"saved {len(made)} times"
        assert made[0]["files"] == [{"id": "1", "name": "Offer [kitchen].pdf", "size": 2048}], made[0]
        changes = made[0]["changes"]
        assert [c["type"] for c in changes] == ["setColor", "setPinned", "setTags", "setReminder", "setPaper"], changes
        assert changes[0]["color"] == "yellow" and changes[1]["pinned"] and changes[2]["tags"] == ["home", "kitchen"], changes
        warned = board.evaluate("() => new Date('2030-04-24T09:00').getTime()")
        assert (changes[3]["due"], changes[4]["drawer"], changes[4]["expires"], changes[4]["warn"]) == (warned, "paper drawer/work", "2030-05-01", ""), changes
        assert {m["type"] for m in board.evaluate("() => window.messages")} <= {"load", "previews", "pickFiles", "create", "remember", "draft"}, "a choice went to Joplin before Close"
        # The next note starts empty.
        assert not is_open()
        body.click()
        assert board.locator(".jd-c-options").inner_text().split("\n") == ["Attach file", "Drawing", "Color", "Pin", "Remind me", "Paper drawer", "Tags"]
        assert not board.locator(".jd-compose .file-chip").count() and text() == ""

        # What the buttons say is what is saved, the same as for a card: a warning stays when only the drawer changes or the
        # paper is taken out; a drawer without a date leaves the reminder alone; a new drawer can be made here too.
        body.fill("Paper")
        def remind():
            option("Remind me").click()
            board.get_by_role("menuitem", name="Next week").click()
        def paper(date):
            option("Paper drawer").click() if option("Paper drawer").count() else option("Work").click()
            board.get_by_label("Drawer", exact=True).select_option("paper drawer/work")
            board.get_by_label("Expires on").fill(date)
            board.get_by_role("menuitem", name="Save").click()
        remind()
        paper("2030-05-01")
        warning = "✓ Wed, Apr 24, 2030, 09:00 AM"
        option("Work").click()
        board.get_by_label("Drawer", exact=True).select_option("paper drawer")
        board.get_by_role("menuitem", name="Save").click()
        assert board.locator(".jd-c-options").inner_text().split("\n")[4:6] == [warning, "✓ Paper drawer · Expires 1 May 2030"], board.locator(".jd-c-options").inner_text()
        option("Paper drawer").click()
        board.get_by_role("menuitem", name="Take out").click()
        assert board.locator(".jd-c-options").inner_text().split("\n")[4:6] == [warning, "Paper drawer"], board.locator(".jd-c-options").inner_text()
        option(warning).click()
        board.get_by_role("menuitem", name="Remove reminder").click()
        assert board.locator(".jd-c-options").inner_text().split("\n")[4:6] == ["Remind me", "Paper drawer"], board.locator(".jd-c-options").inner_text()
        close.click()
        page.wait_for_timeout(200)
        assert sorted((c["type"], c.get("drawer", c.get("due"))) for c in sent("create")[-1]["changes"]) == [("setPaper", ""), ("setReminder", 0)], sent("create")[-1]["changes"]
        body.click()
        body.fill("Paper")
        remind()
        paper("")
        option("Work").click()
        board.get_by_label("Drawer", exact=True).select_option("+")
        page.keyboard.type("Garden")
        page.keyboard.press("Enter")
        board.get_by_role("menuitem", name="Save").click()
        assert not option("Remind me").count() and option("✓ Garden").count() == 1, board.locator(".jd-c-options").inner_text()
        close.click()
        page.wait_for_timeout(200)
        assert [(c["type"], c.get("drawer")) for c in sent("create")[-1]["changes"]] == [("setReminder", None), ("setPaper", "paper drawer/garden")], sent("create")[-1]["changes"]
        body.click()

        # Only a drawing, and one that could not be saved: the box keeps everything, and the next Close tries again.
        option("Drawing").click()
        canvas = board.locator(".jd-draw-overlay canvas")
        box = canvas.bounding_box()
        page.mouse.move(box["x"] + 60, box["y"] + 60)
        page.mouse.down()
        page.mouse.move(box["x"] + 200, box["y"] + 140, steps=5)
        page.mouse.up()
        board.locator(".jd-draw-overlay").get_by_role("button", name="Save").click()
        board.locator(".jd-compose .file-chip").wait_for()
        board.evaluate("() => { window.answers.create = { error: 'file' }; }")
        close.click()
        page.wait_for_timeout(300)
        assert is_open() and board.locator(".jd-compose .file-chip").count() == 1 and close.is_enabled(), "a failed save lost the drawing"
        # The note is there but a choice could not be set: told, and the box empties, or Close would make a second note.
        board.evaluate("() => { window.answers.create = { id: 'x', title: '', color: 'default', tags: [], pinned: false, archived: false, updated: 3, rank: 3000, folderId: 'h', partly: true, preview: { id: 'x', body: '', updated: 3, files: [], image: null } }; }")
        close.click()
        page.wait_for_timeout(300)
        drawn = sent("create")[-1]
        assert drawn["files"][0]["name"].startswith("drawing-") and len(drawn["files"][0]["png"]) > 100 and drawn["drawing"] == "Drawing", drawn["files"][0]["name"]
        assert "not everything" in board.locator(".jd-toast").inner_text() and not is_open()
        # Escape closes the box and keeps what is in it; Close on an empty box throws the choices away.
        body.click()
        body.fill("Later")
        option("Pin").click()
        body.press("Escape")
        assert not is_open() and text() == "Later"
        body.click()
        assert option("✓ Pinned").count() == 1
        body.fill("")
        count = len(sent("create"))
        close.click()
        assert len(sent("create")) == count and not is_open()
        body.click()
        assert option("✓ Pinned").count() == 0

        # Several pasted lines in a list are several items.
        body.fill("- [ ] ")
        body.press("End")
        board.evaluate("""() => { const data = new DataTransfer(); data.setData('text/plain', 'eggs\\ntea');
          document.querySelector('.jd-c-body').dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })); }""")
        assert text().replace("\r", "") == "- [ ] eggs\n- [ ] tea", repr(text())

        # A phone, in the sandboxed frame of Joplin's web app, in Dutch: no files and no drawing there, and nothing sticks out.
        page, board = start("mobile", "nl", "/framed", viewport={"width": 360, "height": 740}, has_touch=True, is_mobile=True)
        board.locator(".jd-c-body").tap()
        assert board.locator(".jd-c-options").inner_text().split("\n") == ["Kleur", "Vastzetten", "Herinner me", "Paper drawer", "Labels"], board.locator(".jd-c-options").inner_text()
        board.locator(".jd-compose").get_by_role("button", name="Checklist").tap()
        page.keyboard.type("melk")
        page.keyboard.press("Enter")
        assert board.locator(".jd-c-body").input_value() == "- [ ] melk\n- [ ] ", repr(board.locator(".jd-c-body").input_value())
        out = board.evaluate("() => { const edge = document.querySelector('.jd-compose').getBoundingClientRect().right; return [...document.querySelectorAll('.jd-compose button:not(.jd-c-format)')].filter((b) => b.getBoundingClientRect().right > edge).length + (document.documentElement.scrollWidth > innerWidth ? 100 : 0); }")
        assert out == 0, f"{out} sticks out"
        assert board.evaluate("() => innerWidth") == 360
        # The formatting is one row that slides; its last button can be reached. After a tap no button looks as if it is on.
        assert board.evaluate("() => new Set([...document.querySelectorAll('.jd-c-format')].map((b) => b.offsetTop)).size") == 1
        board.locator(".jd-compose").get_by_role("button", name="Meer opmaak").tap()
        board.get_by_role("menuitem", name="Citaat").wait_for()
        page.keyboard.press("Escape")
        # With the keyboard open little is left of the screen: Close can still be seen.
        board.locator(".jd-c-option", has_text="Vastzetten").tap()
        page.set_viewport_size({"width": 360, "height": 300})
        page.wait_for_timeout(200)
        low = board.locator(".jd-c-save").bounding_box()
        assert low["y"] + low["height"] <= 300, low
        # The keyboard comes up for a field in a menu: the menu moves along, or it would sit behind the keyboard.
        page.set_viewport_size({"width": 360, "height": 740})
        for word, field in [("Labels", "Labels, met een komma ertussen"), ("Paper drawer", "Verloopt op")]:
            board.locator(".jd-c-option", has_text=word).tap()
            page.set_viewport_size({"width": 360, "height": 300})
            page.wait_for_timeout(200)
            low = board.get_by_label(field).bounding_box()
            assert low["y"] >= 0 and low["y"] + low["height"] <= 300, (word, low)
            page.keyboard.press("Escape")
            page.set_viewport_size({"width": 360, "height": 740})
            page.wait_for_timeout(200)
        # The menus of the cards too.
        board.locator(".jd-c-body").press("Escape")
        board.locator(".note-card .card-actions button[aria-haspopup=dialog]").first.tap()
        page.set_viewport_size({"width": 360, "height": 300})
        page.wait_for_timeout(200)
        low = board.get_by_label("Verloopt op").bounding_box()
        assert low["y"] >= 0 and low["y"] + low["height"] <= 300, low
        page.keyboard.press("Escape")
        page.set_viewport_size({"width": 360, "height": 740})
        board.locator(".jd-c-body").tap()
        board.locator(".jd-c-save").tap()
        page.wait_for_timeout(300)
        assert [(m["body"], len(m["changes"])) for m in board.evaluate("() => window.messages") if m["type"] == "create"] == [("- [ ] melk\n- [ ] ", 1)]
        assert not errors, errors
        browser.close()
    print("a new note has the options of a note that is already there: ok")


main()
