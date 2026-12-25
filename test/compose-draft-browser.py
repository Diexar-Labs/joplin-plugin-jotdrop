"""Run after npm run build: python test/compose-draft-browser.py. The board with a plugin that keeps the draft as src/index.ts does.

Joplin throws the board away when another note opens, and the text in "Take a note" went with it. The box now comes back
as it was: text, files, everything chosen, open or folded. Closing the note, or emptying the box, leaves nothing behind."""
import json
import mimetypes
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BOARD = ('<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
         '<link rel="stylesheet" href="http://jotdrop.test/dist/board.css"></head><body><div id="jotdrop-root"></div>'
         '<script src="http://jotdrop.test/dist/board.js"></script></body></html>')
BRIDGE = """
  window.webviewApi = { onMessage(cb) { window.joplinMessage = cb; }, postMessage: (m) => window.plugin(m) };
"""


class Plugin:
    """What src/index.ts does with these messages; it outlives the page, as the plugin outlives the board."""

    def __init__(self):
        self.draft, self.made, self.fail, self.log = None, [], False, []

    def __call__(self, m):
        self.log.append(m)
        if m["type"] == "load":
            card = {"id": "n1", "title": "Another note", "color": "default", "tags": [], "pinned": False, "archived": False, "updated": 1, "rank": 1000, "folderId": "h"}
            return {"locale": "en", "platform": "desktop", "cards": [card], "folders": [{"id": "h", "title": "JotDrop"}], "boardFolder": "h",
                    "drawers": ["paper drawer/work"], "scroll": None, "view": None, "draft": self.draft if m.get("draft") else None}
        if m["type"] == "draft":
            self.draft = {**(self.draft or {}), **m["draft"]} if m["draft"] else None
            return True
        if m["type"] == "previews":
            return [{"id": i, "body": "text", "updated": 1, "files": [], "image": None} for i in m["ids"]]
        if m["type"] == "pickFiles":
            return [{"id": "1", "name": "Offer.pdf", "size": 2048}]
        if m["type"] == "create":
            if self.fail:
                return {"error": "disk"}
            self.made.append(m)
            if self.draft and (self.draft["title"], self.draft["body"]) == (m["title"], m["body"]):
                self.draft = None
            i = f"n{len(self.made) + 1}"
            return {"id": i, "title": m["title"], "color": "default", "tags": [], "pinned": False, "archived": False, "updated": 2, "rank": 2000, "folderId": "h",
                    "partly": False, "preview": {"id": i, "body": m["body"], "updated": 2, "files": [], "image": None}}
        return {}


def serve(route):
    path = urlparse(route.request.url).path
    if path == "/":
        return route.fulfill(content_type="text/html; charset=utf-8", body=BOARD)
    file = (ROOT / path.lstrip("/")).resolve()
    assert file.is_relative_to(ROOT)
    route.fulfill(path=str(file), content_type=(mimetypes.guess_type(str(file))[0] or "application/octet-stream") + "; charset=utf-8")


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge")
        errors = []
        for phone in (False, True):
            plugin = Plugin()
            page = browser.new_context(viewport={"width": 412, "height": 800} if phone else {"width": 1100, "height": 800}, has_touch=phone, is_mobile=phone).new_page()
            page.set_default_timeout(5000)
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.expose_function("plugin", plugin)
            page.route("http://jotdrop.test/**", serve)
            page.add_init_script(BRIDGE)
            title, body, form = page.locator(".jd-c-title"), page.locator(".jd-c-body"), page.locator(".jd-compose")
            option = lambda word: page.locator(".jd-c-option", has_text=word)
            is_open = lambda: form.evaluate("(el) => el.classList.contains('is-open')")

            def another_note_and_back():
                # The page goes without any event the board could save on: Joplin removes the frame.
                page.goto("about:blank")
                page.goto("http://jotdrop.test/", wait_until="networkidle")
                page.locator(".note-card").first.wait_for()

            another_note_and_back()
            assert plugin.draft is None and not is_open() and not [m for m in plugin.log if m["type"] == "draft"], "an empty box was sent"

            # Text, and everything that was chosen.
            body.click()
            title.fill("Shopping")
            body.fill("- [ ] milk")
            page.keyboard.press("End")
            page.keyboard.type(" and bread")
            another_note_and_back()
            assert (title.input_value(), body.input_value()) == ("Shopping", "- [ ] milk and bread"), (title.input_value(), body.input_value())
            assert is_open() and page.locator(".jd-c-where").inner_text() == "Saves to: JotDrop", page.locator(".jd-c-where").inner_text()
            assert page.evaluate("() => document.activeElement === document.body"), "the box took the focus"
            option("Color").click()
            page.get_by_role("menuitemradio", name="Yellow").click()
            option("Pin").click()
            option("Attach file").click()
            page.locator(".jd-compose .file-chip").wait_for()
            body.press("End")
            page.keyboard.type("!")
            typed = [m["draft"] for m in plugin.log if m["type"] == "draft"][-1]
            assert "files" not in typed, "the files went along with a key"
            another_note_and_back()
            assert option("✓ Color: Yellow").count() and option("✓ Pinned").count(), page.locator(".jd-c-options").inner_text()
            assert page.locator(".jd-compose .file-chip-name").all_inner_texts() == ["Offer.pdf"]
            assert body.input_value() == "- [ ] milk and bread!"

            # A board that loads again while you type leaves the box alone.
            body.press("End")
            page.keyboard.type("?")
            page.evaluate("() => joplinMessage({ message: { type: 'changed' } })")
            page.wait_for_timeout(500)
            assert body.input_value() == "- [ ] milk and bread!?" and page.evaluate("() => document.activeElement.className") == "jd-c-body"

            # A note that could not be saved is still there; saved, all that was chosen goes along, and nothing comes back.
            plugin.fail = True
            page.locator(".jd-c-save").click()
            page.wait_for_timeout(200)
            another_note_and_back()
            assert body.input_value() == "- [ ] milk and bread!?"
            plugin.fail = False
            page.locator(".jd-c-save").click()
            page.locator(".note-card", has_text="Shopping").wait_for()
            assert len(plugin.made) == 1 and [c["type"] for c in plugin.made[0]["changes"]] == ["setColor", "setPinned"] and plugin.made[0]["files"][0]["id"] == "1", plugin.made
            assert plugin.draft is None
            another_note_and_back()
            assert body.input_value() == title.input_value() == "" and not is_open() and not page.locator(".jd-compose .file-chip").count()

            # Escape folds the box and keeps the text; it comes back folded. An emptied box leaves nothing.
            body.click()
            page.keyboard.type("later")
            page.keyboard.press("Escape")
            another_note_and_back()
            assert body.input_value() == "later" and not is_open()
            body.fill("")
            assert plugin.draft is None
            page.context.close()
        assert not errors, errors
        browser.close()
    print("compose draft OK")


main()
