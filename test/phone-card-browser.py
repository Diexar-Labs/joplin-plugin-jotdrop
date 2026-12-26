"""Run after npm run build: python test/phone-card-browser.py [folder for screenshots]. Synthetic Joplin bridge only.

The card about the Android app (Eric, 25 Dec): on the plain board only, not in a drawer, the archive or a search; its button
goes through Joplin (a plugin page cannot open the browser itself), and closed is closed."""
import json
import mimetypes
import sys
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BRIDGE = """
  window.posted = [];
  window.webviewApi = { onMessage(cb) {}, async postMessage(m) {
    window.posted.push(m.type);
    if (m.type === 'load') return DATA;
    if (m.type === 'previews') return m.ids.map(id => ({id, body: 'Short note', updated: 1, files: []}));
    if (m.type === 'search') return [];
    return {};
  } };
"""


def main():
    shots = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    cards = [{"id": f"n{i}", "title": f"Note {i}", "color": "default", "tags": ["paper-drawer"] if i == 3 else [], "pinned": i == 0, "archived": i == 2, "updated": 1, "rank": 100 - i, "folderId": "h"} for i in range(6)]

    def serve(route):
        path = urlparse(route.request.url).path
        if path == "/":
            route.fulfill(content_type="text/html; charset=utf-8", body='<html><head><meta charset="utf-8"><link rel="stylesheet" href="/dist/board.css"></head><body><div id="jotdrop-root"></div><script src="/dist/board.js"></script></body></html>')
        else:
            file = (ROOT / path.lstrip("/")).resolve()
            assert file.is_relative_to(ROOT)
            route.fulfill(path=str(file), content_type=(mimetypes.guess_type(str(file))[0] or "application/octet-stream") + "; charset=utf-8")

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True, channel="msedge")
        try:
            def board(phone_card=True, locale="en", width=1100, scheme="light", some=cards):
                data = {"locale": locale, "platform": "desktop", "cards": some, "folders": [{"id": "h", "title": "Home"}], "boardFolder": "h", "drawers": [], "scroll": None, "view": None, "phoneCard": phone_card, "cloud": {"connected": False}}
                page = browser.new_context(viewport={"width": width, "height": 800}, color_scheme=scheme).new_page()
                page.set_default_timeout(5000)
                page.errors = []
                page.on("pageerror", lambda error: page.errors.append(str(error)))
                page.add_init_script(BRIDGE.replace("DATA", json.dumps(data)))
                page.route("**/*", serve)
                page.goto("http://jotdrop.test/")
                (page.locator(".note-card") if some else page.locator(".jd-empty")).first.wait_for()
                return page

            for locale, title, get, close in (("en", "Get JotDrop on your Android phone", "Get it on Google Play", "Don't show again"), ("nl", "Zet JotDrop ook op je Android-telefoon", "Haal hem op Google Play", "Niet meer tonen")):
                for width, scheme in ((1100, "light"), (360, "dark")):
                    page = board(locale=locale, width=width, scheme=scheme)
                    card = page.get_by_role("region", name=title)
                    card.wait_for()
                    assert card.bounding_box()["y"] < page.locator(".note-card").first.bounding_box()["y"], "above the notes"
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{locale} {width}: nothing sticks out"
                    if shots:
                        page.screenshot(path=str(shots / f"joplin-kaart-{locale}-{width}.png"))
                    card.get_by_role("button", name=get).click()
                    assert "androidApp" in page.evaluate("posted") and card.is_visible(), "the button asks Joplin and the card stays"
                    if width < 600:
                        continue  # The archive and the search sit in the menu here; the rule is the same code.
                    page.locator(".jd-archive").click()
                    page.locator(".note-card").filter(has_text="Note 2").wait_for()
                    assert card.count() == 0, "not in the archive"
                    page.locator(".jd-archive").click()
                    card.wait_for()
                    page.locator(".jd-search").fill("Note 4")
                    card.wait_for(state="detached")
                    page.locator(".jd-search").fill("")
                    card.wait_for()
                    card.get_by_role("button", name=close).click()
                    assert card.count() == 0 and "closePhoneCard" in page.evaluate("posted")
                    page.locator(".jd-archive").click()
                    page.locator(".jd-archive").click()
                    page.locator(".note-card").filter(has_text="Note 1").wait_for()
                    assert card.count() == 0, "closed is closed"
                    assert not page.errors, page.errors
            for page in (board(phone_card=False), board(some=[])):
                assert page.get_by_text("Get JotDrop on your Android phone").count() == 0, "no card without the flag, and none on an empty board"
        finally:
            browser.close()
    print("phone card: ok")


if __name__ == "__main__":
    main()
