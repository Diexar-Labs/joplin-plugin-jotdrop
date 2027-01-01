"""Run after npm run build: python test/audio-popover-browser.py. Synthetic Joplin bridge only.

joplin #52 (mrjo118, 3 Dec): the speed menu (three dots) and, on the desktop, the volume slider of the audio player on a card
stay open until you tap somewhere else, and that tap landed on a card and opened it, which also stopped the sound. A tap
outside the player now only closes what the player has open. The browser draws those popups itself, so this test checks
the board's rule rather than the popup: a press on the player that did not play, pause, pick a speed or seek leaves it
open; the next press outside it opens nothing; the press after that opens the card. After play the next tap opens a card
straight away. The volume slider also has to fit in the player on a narrow card (mrjo118, 9 Dec)."""
import base64
import io
import json
import mimetypes
import wave
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import Error, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def silence(seconds):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(8000)
        w.writeframes(b"\x00\x00" * 8000 * seconds)
    return "data:audio/wav;base64," + base64.b64encode(buf.getvalue()).decode()


BRIDGE = """
  window.data = DATA; window.posts = [];
  window.webviewApi = {
    onMessage(cb) { window.joplinMessage = cb; },
    async postMessage(m) {
      window.posts.push(m);
      if (m.type === 'load') return JSON.parse(JSON.stringify(data));
      if (m.type === 'previews') return m.ids.map(id => ({id, body: 'Short note', updated: 1, files: [], audio: id === 'a0' ? AUDIO : null}));
      if (m.type === 'search') return [];
      return {};
    }
  };
  // Which media events the player fired, so a different control layout shows up as a test error and not as a pass.
  window.mediaEvents = [];
  document.addEventListener('DOMContentLoaded', () => {
    for (const type of ['play', 'pause', 'ratechange', 'seeked', 'volumechange'])
      document.addEventListener(type, (e) => { if (e.target.matches && e.target.matches('audio')) window.mediaEvents.push(type); }, true);
  });
"""


def serve(route):
    path = urlparse(route.request.url).path
    if path == "/":
        route.fulfill(content_type="text/html; charset=utf-8", body='<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/dist/board.css"></head><body><div id="jotdrop-root"></div><script src="/dist/board.js"></script></body></html>')
    else:
        file = (ROOT / path.lstrip("/")).resolve()
        assert file.is_relative_to(ROOT)
        route.fulfill(path=str(file), content_type=(mimetypes.guess_type(str(file))[0] or "application/octet-stream") + "; charset=utf-8")


def board(browser, phone):
    cards = [{"id": f"a{i}", "title": f"Note {i}", "color": "default", "tags": [], "pinned": False, "archived": False, "updated": 1, "rank": 1000 - i, "folderId": "f"} for i in range(4)]
    data = {"locale": "en", "platform": "mobile" if phone else "desktop", "cards": cards, "folders": [{"id": "f", "title": "Synthetic"}], "boardFolder": "f", "drawers": [], "scroll": None}
    context = browser.new_context(viewport={"width": 412, "height": 900} if phone else {"width": 1280, "height": 900}, has_touch=phone, is_mobile=phone)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("http://jotdrop.test/**", serve)
    page.add_init_script(BRIDGE.replace("DATA", json.dumps(data)).replace("AUDIO", json.dumps(silence(60))))
    page.goto("http://jotdrop.test/", wait_until="networkidle")
    page.locator("audio.card-audio").wait_for()
    page.wait_for_function("document.querySelector('audio.card-audio').readyState >= 1")
    return page, errors


def opened(page):
    return [m["id"] for m in page.evaluate("window.posts") if m["type"] == "open"]


def press(page, phone, x, y):
    if phone:
        page.touchscreen.tap(x, y)
    else:
        page.mouse.click(x, y)
    page.wait_for_timeout(300)


def player(page):
    return page.locator("audio.card-audio").bounding_box()


def card_point(page, id):
    box = page.locator(f'.note-card[data-id="{id}"] h3').bounding_box()
    return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2


PARTS = {"-webkit-media-controls-volume-slider": "slider", "-webkit-media-controls-mute-button": "speaker", "-internal-media-controls-overflow-button": "dots"}


def player_parts(page):
    """Where the browser's own controls stand in the player: left and right edge, measured from the player's left edge."""
    cdp = page.context.new_cdp_session(page)
    left = page.locator("audio.card-audio").bounding_box()["x"]
    found = {}

    def walk(node):
        names = node.get("attributes") or []
        part = PARTS.get(dict(zip(names[0::2], names[1::2])).get("pseudo"))
        if part:
            try:
                quad = cdp.send("DOM.getBoxModel", {"backendNodeId": node["backendNodeId"]})["model"]["border"]
                found[part] = min(quad[0::2]) - left, max(quad[0::2]) - left
            except Error:
                pass  # not on the screen
        for child in (node.get("shadowRoots") or []) + (node.get("children") or []):
            walk(child)
    walk(cdp.send("DOM.getDocument", {"depth": -1, "pierce": True})["root"])
    cdp.detach()
    assert set(found) == set(PARTS.values()), f"the player of this browser has other parts: {found}"
    return found


def check_volume_fits(page):
    """At every width a card gives the player, the speaker, the open volume slider and the three dots stay inside it (#52)."""
    page.evaluate("() => { const card = document.querySelector('audio.card-audio').closest('.note-card'); card.style.overflow = 'visible'; card.style.zIndex = '5'; }")
    for width in (144, 160, 176, 194, 208, 220, 241, 262, 284, 300, 340):
        page.evaluate("(w) => { document.querySelector('audio.card-audio').style.width = w + 'px'; }", width)
        page.mouse.move(2, 2)
        page.wait_for_timeout(250)
        rest = player_parts(page)
        assert rest["dots"][1] <= width - 8, f"{width}px: the three dots stick out of the player: {rest}"
        box = page.locator("audio.card-audio").bounding_box()
        page.mouse.move(box["x"] + sum(rest["speaker"]) / 2, box["y"] + box["height"] / 2)
        for _ in range(20):  # the slider takes a moment to slide out
            page.wait_for_timeout(100)
            out = player_parts(page)
            if out["slider"][1] - out["slider"][0] >= (50 if width >= 194 else 14):
                break
        else:
            raise AssertionError(f"{width}px: the volume slider did not come out: {out}")
        assert out["slider"][0] >= 42 and out["dots"][1] <= width - 8, f"{width}px: with the volume slider out the controls do not fit: {out}"


def check(browser, phone):
    where = "phone" if phone else "desktop"
    page, errors = board(browser, phone)
    a = player(page)

    # The three dots at the right end of the player: no play, rate or seek event, so the menu may be open.
    page.evaluate("window.mediaEvents = []")
    press(page, phone, a["x"] + a["width"] - 14, a["y"] + a["height"] / 2)
    events = page.evaluate("window.mediaEvents")
    assert not set(events) & {"play", "pause", "ratechange", "seeked"}, f"{where}: the press on the three dots did more than open the menu: {events}"
    assert page.evaluate("document.querySelector('audio.card-audio').paused"), f"{where}: the three dots started the sound"
    assert page.evaluate("document.activeElement.matches('audio.card-audio')"), f"{where}: the press on the player did not give it the focus"
    x, y = card_point(page, "a2")
    press(page, phone, x, y)
    assert opened(page) == [], f"{where}: the tap that closes the player's menu opened a card: {opened(page)}"
    press(page, phone, x, y)
    assert opened(page) == ["a2"], f"{where}: the tap after closing the menu did not open the card: {opened(page)}"
    page.context.close()

    # After play the next tap opens a card straight away. Play, then the three dots, then a tap outside: that tap only
    # closes the menu again, and the sound plays on.
    page, errors2 = board(browser, phone)
    a = player(page)
    page.evaluate("window.mediaEvents = []")
    press(page, phone, a["x"] + 16, a["y"] + a["height"] / 2)
    page.wait_for_function("!document.querySelector('audio.card-audio').paused")
    press(page, phone, a["x"] + a["width"] - 14, a["y"] + a["height"] / 2)
    x, y = card_point(page, "a1")
    press(page, phone, x, y)
    assert opened(page) == [], f"{where}: after play, the tap that closes the menu opened a card: {opened(page)}"
    assert not page.evaluate("document.querySelector('audio.card-audio').paused"), f"{where}: the sound stopped"
    press(page, phone, x, y)
    assert opened(page) == ["a1"], f"{where}: the tap after closing the menu did not open the card: {opened(page)}"
    page.context.close()

    page, errors4 = board(browser, phone)
    a = player(page)
    press(page, phone, a["x"] + 16, a["y"] + a["height"] / 2)
    page.wait_for_function("!document.querySelector('audio.card-audio').paused")
    x, y = card_point(page, "a1")
    press(page, phone, x, y)
    assert opened(page) == ["a1"], f"{where}: after play the tap on a card did not open it: {opened(page)}"
    page.context.close()
    errors2 += errors4

    # Pause counts as done too: play, pause, and the next tap opens a card straight away; the sound stays paused.
    page, errors5 = board(browser, phone)
    a = player(page)
    press(page, phone, a["x"] + 16, a["y"] + a["height"] / 2)
    page.wait_for_function("!document.querySelector('audio.card-audio').paused")
    page.wait_for_timeout(500)
    press(page, phone, a["x"] + 16, a["y"] + a["height"] / 2)
    assert page.evaluate("document.querySelector('audio.card-audio').paused"), f"{where}: the second press on play did not pause"
    x, y = card_point(page, "a1")
    press(page, phone, x, y)
    assert opened(page) == ["a1"], f"{where}: after pause the tap on a card did not open it: {opened(page)}"
    page.context.close()
    errors2 += errors5

    # Dragging along the time bar: the player lets go of the focus at each jump, which must not cut the drag short, and
    # the next tap opens a card straight away.
    page, errors6 = board(browser, phone)
    page.evaluate("() => { const a = document.querySelector('audio.card-audio'); a.style.width = '380px'; a.closest('.note-card').style.overflow = 'visible'; }")
    page.wait_for_timeout(300)
    a = player(page)
    y = a["y"] + a["height"] / 2
    x0, x1 = a["x"] + 115, a["x"] + a["width"] - 100
    page.evaluate("window.mediaEvents = []")
    if phone:
        cdp = page.context.new_cdp_session(page)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x0, "y": y}]})
        for i in range(1, 11):
            page.wait_for_timeout(40)
            cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x0 + (x1 - x0) * i / 10, "y": y}]})
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    else:
        page.mouse.move(x0, y)
        page.mouse.down()
        page.mouse.move(x1, y, steps=10)
        page.mouse.up()
    page.wait_for_timeout(500)
    seeks = page.evaluate("window.mediaEvents").count("seeked")
    assert seeks >= 5, f"{where}: the drag along the time bar did not seek step by step ({seeks} seeks); check the player layout"
    assert page.evaluate("document.querySelector('audio.card-audio').currentTime") > 50, f"{where}: the drag along the time bar stopped short"
    x, cy = card_point(page, "a2")
    press(page, phone, x, cy)
    assert opened(page) == ["a2"], f"{where}: after dragging the time bar the tap on a card did not open it: {opened(page)}"
    page.context.close()
    errors2 += errors6

    # A change from Joplin while the menu is open waits: the player stays the same element, the tap outside only closes
    # the menu, then the board reloads and the next tap opens the card.
    page, errors7 = board(browser, phone)
    a = player(page)
    page.evaluate("document.querySelector('audio.card-audio').original = true")
    press(page, phone, a["x"] + a["width"] - 14, a["y"] + a["height"] / 2)
    page.evaluate("() => { data.cards[2].title = 'Changed'; window.joplinMessage({ message: { type: 'changed' } }); }")
    page.wait_for_timeout(1500)
    assert page.evaluate("!!document.querySelector('audio.card-audio').original"), f"{where}: the board reloaded while the player's menu was open"
    x, y = card_point(page, "a2")
    press(page, phone, x, y)
    assert opened(page) == [], f"{where}: the tap that closes the player's menu opened a card: {opened(page)}"
    page.wait_for_function("document.querySelector('.note-card[data-id=\"a2\"] h3').textContent === 'Changed'", timeout=3000)
    x, y = card_point(page, "a2")
    press(page, phone, x, y)
    assert opened(page) == ["a2"], f"{where}: after the reload the tap on a card did not open it: {opened(page)}"
    page.context.close()
    errors2 += errors7

    # With the menu open a long press on another card closes the menu and picks nothing up either.
    page, errors3 = board(browser, phone)
    a = player(page)
    press(page, phone, a["x"] + a["width"] - 14, a["y"] + a["height"] / 2)
    x, y = card_point(page, "a3")
    if phone:
        cdp = page.context.new_cdp_session(page)
        point = [{"x": x, "y": y}]
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": point})
        page.wait_for_timeout(600)
        dragging = page.evaluate("!!document.querySelector('.is-card-dragging')")
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    else:
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 40, y + 40, steps=5)
        dragging = page.evaluate("!!document.querySelector('.is-card-dragging')")
        page.mouse.up()
    page.wait_for_timeout(300)
    assert not dragging, f"{where}: the press that closes the player's menu picked a card up"
    assert opened(page) == [], f"{where}: the press that closes the player's menu opened a card: {opened(page)}"
    page.context.close()
    assert not errors and not errors2 and not errors3, errors + errors2 + errors3


def check_volume_desktop(browser):
    """The desktop volume slider stays out after it was moved, until a click elsewhere: that click only closes it."""
    page, errors = board(browser, False)
    a = player(page)
    y = a["y"] + a["height"] / 2
    speaker = player_parts(page)["speaker"]
    page.mouse.move(a["x"] + sum(speaker) / 2, y)  # over the volume button: the slider slides out
    page.wait_for_timeout(500)
    page.evaluate("window.mediaEvents = []")
    page.evaluate("document.querySelector('audio.card-audio').volume = 1")
    page.evaluate("window.mediaEvents = []")
    page.mouse.click(a["x"] + sum(player_parts(page)["slider"]) / 2, y)
    page.wait_for_timeout(300)
    events = page.evaluate("window.mediaEvents")
    if "volumechange" not in events:
        raise SystemExit(f"desktop: could not reach the volume slider in this browser (events {events}); check the player layout")
    x, cy = card_point(page, "a2")
    page.mouse.click(x, cy)
    page.wait_for_timeout(300)
    assert opened(page) == [], f"desktop: the click that closes the volume slider opened a card: {opened(page)}"
    page.mouse.click(x, cy)
    page.wait_for_timeout(300)
    assert opened(page) == ["a2"], f"desktop: the click after closing the volume slider did not open the card: {opened(page)}"
    page.context.close()
    page, errors2 = board(browser, False)
    check_volume_fits(page)
    errors += errors2
    assert not errors, errors
    page.context.close()


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge")
        check(browser, phone=False)
        check(browser, phone=True)
        check_volume_desktop(browser)
        browser.close()
    print("PASS audio-popover-browser")


if __name__ == "__main__":
    main()
