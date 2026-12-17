"""Run after npm run build: python test/board-corner-browser.py. Synthetic Joplin bridge only.

#109 (mrjo118, 24 and 26 Nov): the cut-off bit of a card's folded corner was painted, in the page colour and later in the
shadow's colour, so it showed as a square corner on anything else: the amber shadow under the pointer stuck out past the fold
on a phone. It has to be open. The board lies on magenta for the measurement, a colour the plugin never uses; the cut-off bit
shows it at rest, under the pointer and halfway through the shadow fading in and out, while the flap and the shadow are still
there. Checked on the pixels, in light and dark.

#48 (mrjo118): with the Straight cards setting on, the board gets data-cards="straight" and the cards lose the tilt, the
folded corner and the tape; under the pointer a soft grey shadow takes the place of the amber one and the card stays put.
The pushpin of a pinned card and the tilt of the handwritten count stay.

#48 (mrjo118, 7 Dec): on a touch screen neither look shows the hover state; keyboard focus still does."""
import io
import json
import mimetypes
from pathlib import Path
from urllib.parse import urlparse

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
MAGENTA = (255, 0, 255)

BRIDGE = """
  window.webviewApi = {
    onMessage(cb) {},
    async postMessage(m) {
      if (m.type === 'load') return DATA;
      if (m.type === 'previews') return m.ids.map(id => ({id, body: 'Short note', updated: 1, files: []}));
      return {};
    }
  };
"""

# Pauses every running transition at the given millisecond and returns what was transitioning.
PAUSE = """async (ms) => {
  const paper = document.querySelector('.note-card .card-paper');
  getComputedStyle(paper).filter;
  for (let i = 0; i < 5 && !document.getAnimations().length; i++) await new Promise(r => requestAnimationFrame(r));
  const running = document.getAnimations();
  for (const animation of running) { animation.pause(); animation.currentTime = ms; }
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  return running.map(a => (a.effect && a.effect.pseudoElement || '') + a.transitionProperty).sort();
}"""


def main():
    cards = [{"id": f"n{i}", "title": f"Note {i}", "color": "default", "tags": [], "pinned": False, "archived": False, "updated": 1, "rank": 100 - i, "folderId": "h"} for i in range(4)]
    data = {"locale": "en", "platform": "desktop", "cards": cards, "folders": [{"id": "h", "title": "Home"}], "boardFolder": "h", "drawers": [], "scroll": None, "view": None}

    def serve(route):
        path = urlparse(route.request.url).path
        if path == "/":
            route.fulfill(content_type="text/html; charset=utf-8", body='<html><head><meta charset="utf-8"><link rel="stylesheet" href="/dist/board.css"></head><body><div id="jotdrop-root"></div><script src="/dist/board.js"></script></body></html>')
        else:
            file = (ROOT / path.lstrip("/")).resolve()
            assert file.is_relative_to(ROOT)
            route.fulfill(path=str(file), content_type=(mimetypes.guess_type(str(file))[0] or "application/octet-stream") + "; charset=utf-8")

    def distance(a, b):
        return max(abs(x - y) for x, y in zip(a[:3], b[:3]))

    results = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge")
        try:
            for scheme in ("light", "dark"):
                context = browser.new_context(viewport={"width": 1000, "height": 700}, color_scheme=scheme)
                page = context.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.route("http://jotdrop.test/**", serve)
                page.add_init_script(BRIDGE.replace("DATA", json.dumps(data)))
                page.goto("http://jotdrop.test/", wait_until="networkidle")
                card = page.locator(".note-card").first
                card.wait_for()
                # Only the angle is taken away, so a pixel lands on the same spot of every card; the page turns magenta.
                page.add_style_tag(content=".card-paper { rotate: 0deg !important; } html, body { background: rgb(255, 0, 255) !important; }")

                def sample():
                    left, right, bottom = card.locator(".card-paper").evaluate("(e) => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.bottom]; }")
                    shot = Image.open(io.BytesIO(page.screenshot())).convert("RGB")
                    # "under": just below the paper, in the middle: the amber shadow under the pointer.
                    return {"cut": shot.getpixel((round(right) - 2, round(bottom) - 2)), "flap": shot.getpixel((round(right) - 11, round(bottom) - 11)),
                            "under": shot.getpixel((round((left + right) / 2), round(bottom) + 2))}

                def open_corner(found, why):
                    assert distance(found["cut"], MAGENTA) <= 6, (scheme, why, found)
                    assert distance(found["flap"], MAGENTA) > 60, (scheme, "the flap is still drawn", found)

                away = lambda: page.mouse.move(990, 690)
                away()
                page.wait_for_timeout(400)
                rest = sample()
                open_corner(rest, "at rest the cut-off bit shows what lies under the card")
                assert distance(rest["under"], MAGENTA) <= 6, (scheme, "no shadow at rest", rest)

                card.hover()
                page.wait_for_timeout(400)
                lifted = sample()
                open_corner(lifted, "under the pointer the cut-off bit shows what lies under the card, not a painted corner")
                # In dark the shadow is the quiet yellow of the panel edges (#73, mrjo118 on 17 Dec).
                shadow = (244, 196, 88) if scheme == "light" else (106, 92, 58)
                assert distance(lifted["under"], shadow) <= 6, (scheme, "under the pointer the paper lies on the amber shadow", lifted)

                # Halfway out, and halfway in.
                away()
                leaving_props = page.evaluate(PAUSE, 75)
                leaving = sample()
                open_corner(leaving, ("fading out", leaving_props))
                page.evaluate("document.getAnimations().forEach(a => a.finish())")
                card.hover()
                entering_props = page.evaluate(PAUSE, 75)
                entering = sample()
                open_corner(entering, ("fading in", entering_props))
                page.evaluate("document.getAnimations().forEach(a => a.finish())")

                assert not errors, errors
                results[scheme] = {"rest": rest["cut"], "lifted": lifted["cut"], "leaving": leaving["cut"], "entering": entering["cut"]}
                context.close()

            # Less motion: the shadow comes and goes at once.
            context = browser.new_context(viewport={"width": 1000, "height": 700}, reduced_motion="reduce")
            page = context.new_page()
            page.route("http://jotdrop.test/**", serve)
            page.add_init_script(BRIDGE.replace("DATA", json.dumps(data)))
            page.goto("http://jotdrop.test/", wait_until="networkidle")
            page.locator(".note-card").first.wait_for()
            duration = page.locator(".note-card .card-paper").first.evaluate("(e) => getComputedStyle(e).transitionDuration")
            assert set(duration.replace(" ", "").split(",")) == {"0s"}, duration
            context.close()

            # Straight cards (#48): the setting comes in with the board data, the first card is pinned.
            straight = {**data, "straightCards": True, "cards": [{**cards[0], "pinned": True}, *cards[1:]]}
            # Small and light (#48, mrjo118 on 9 Dec: the old one was too harsh and dark; Eric chose B): the same in the web app
            # and Obsidian.
            GREY = "drop-shadow(rgba(0, 0, 0, 0.16) 0px 1px 2px) drop-shadow(rgba(0, 0, 0, 0.07) 0px 1px 3px)"
            for scheme in ("light", "dark"):
                context = browser.new_context(viewport={"width": 1000, "height": 700}, color_scheme=scheme)
                page = context.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.route("http://jotdrop.test/**", serve)
                page.add_init_script(BRIDGE.replace("DATA", json.dumps(straight)))
                page.goto("http://jotdrop.test/", wait_until="networkidle")
                card = page.locator(".note-card.is-pinned").first
                card.wait_for()
                # No rotate override this time: the tilt has to be gone by itself.
                page.add_style_tag(content="html, body { background: rgb(255, 0, 255) !important; }")
                assert page.evaluate("document.documentElement.dataset.cards") == "straight"

                def look():
                    return card.evaluate("""(e) => {
                      const paper = e.querySelector('.card-paper'), r = paper.getBoundingClientRect();
                      return { rect: [r.left, r.top, r.right, r.bottom], rotate: getComputedStyle(paper).rotate, translate: getComputedStyle(paper).translate,
                               tape: getComputedStyle(e.querySelector('.card-tape'), '::before').content,
                               pin: getComputedStyle(e.querySelector('.card-pin[aria-pressed="true"]')).opacity,
                               count: getComputedStyle(document.querySelector('.jd-count')).transform };
                    }""")

                def pixels(rect):
                    left, _, right, bottom = rect
                    shot = Image.open(io.BytesIO(page.screenshot())).convert("RGB")
                    return {"corner": shot.getpixel((round(right) - 5, round(bottom) - 5)), "flap": shot.getpixel((round(right) - 11, round(bottom) - 11)),
                            "left": shot.getpixel((round(left) + 5, round(bottom) - 5)), "under": shot.getpixel((round((left + right) / 2), round(bottom) + 2))}

                page.mouse.move(990, 690)
                page.wait_for_timeout(400)
                rest = look()
                assert rest["rotate"] == "none", (scheme, "no tilt", rest)
                assert rest["tape"] == "none", (scheme, "no tape on a pinned card", rest)
                assert rest["pin"] == "1", (scheme, "a pinned card keeps its pushpin", rest)
                assert rest["count"] != "none", (scheme, "the handwritten count keeps its tilt", rest)
                at_rest = pixels(rest["rect"])
                # The bottom-right corner is drawn like the bottom-left one: no cut, no flap.
                assert distance(at_rest["corner"], MAGENTA) > 60, (scheme, "the corner is paper, not cut off", at_rest)
                assert distance(at_rest["corner"], at_rest["left"]) <= 6, (scheme, "the bottom-right corner looks like the bottom-left one", at_rest)
                assert distance(at_rest["flap"], at_rest["left"]) <= 6, (scheme, "no flap", at_rest)
                assert distance(at_rest["under"], MAGENTA) <= 6, (scheme, "no shadow at rest", at_rest)

                card.hover()
                page.wait_for_timeout(400)
                lifted = look()
                assert lifted["rect"] == rest["rect"] and lifted["translate"] == "none", (scheme, "the card stays put under the pointer", rest, lifted)
                shadow = card.evaluate("(e) => getComputedStyle(e.querySelector('.card-paper')).filter")
                assert shadow == GREY, (scheme, "the small, light grey shadow under the pointer", shadow)
                hovered = pixels(lifted["rect"])
                assert distance(hovered["corner"], at_rest["left"]) <= 6, (scheme, "under the pointer the corner stays closed", hovered)
                assert distance(hovered["under"], (244, 196, 88)) > 60 and hovered["under"][1] <= 20, (scheme, "no amber under the pointer", hovered)
                assert distance(hovered["under"], MAGENTA) > 6, (scheme, "a grey shadow under the pointer", hovered)

                assert not errors, errors
                results[f"straight-{scheme}"] = {"corner": at_rest["corner"], "under": hovered["under"]}
                context.close()

            # A touch screen (#48, mrjo118 on 7 Dec; Eric: every app reacts the same way, only the look may differ): a phone
            # keeps :hover on the card it last touched, so the hover look is for a mouse only, for playful and straight cards
            # alike, as in the web app. A brief long press that slides off, and :hover forced on the card through the DevTools
            # protocol, leave the card as it was at rest; keyboard focus still shows the hover look.
            for name, board in (("playful", data), ("straight", straight)):
                context = browser.new_context(viewport={"width": 393, "height": 780}, has_touch=True, is_mobile=True)
                page = context.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.route("http://jotdrop.test/**", serve)
                page.add_init_script(BRIDGE.replace("DATA", json.dumps(board)))
                page.goto("http://jotdrop.test/", wait_until="networkidle")
                card = page.locator(".note-card").first
                card.wait_for()
                assert page.evaluate("matchMedia('(hover: none)').matches"), "the test screen has no hover, like a phone"

                def paper():
                    return card.evaluate("(e) => { const s = getComputedStyle(e.querySelector('.card-paper')); return { translate: s.translate, filter: s.filter }; }")

                rest = paper()
                assert rest["translate"] == "none", (name, rest)
                card.evaluate("(e) => e.focus({ focusVisible: true })")
                page.wait_for_timeout(400)
                assert card.evaluate("(e) => e.matches(':focus-visible')"), (name, "the card has keyboard focus")
                focused = paper()
                if name == "playful":
                    assert focused["translate"] == "-2px -2px" and "244, 196, 88" in focused["filter"], (name, "keyboard focus lifts the card", focused)
                else:
                    assert focused["translate"] == "none" and focused["filter"] == GREY, (name, "keyboard focus shows the grey shadow", focused)
                card.evaluate("(e) => e.blur()")
                page.wait_for_timeout(400)

                cdp = context.new_cdp_session(page)
                box = card.bounding_box()
                point = {"x": box["x"] + 40, "y": box["y"] + 20}
                cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [point]})
                page.wait_for_timeout(250)
                cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": point["x"] + 150, "y": point["y"]}]})
                cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
                page.wait_for_timeout(400)
                pressed = paper()
                cdp.send("DOM.enable")
                cdp.send("CSS.enable")
                node = cdp.send("DOM.querySelector", {"nodeId": cdp.send("DOM.getDocument")["root"]["nodeId"], "selector": ".note-card"})["nodeId"]
                cdp.send("CSS.forcePseudoState", {"nodeId": node, "forcedPseudoClasses": ["hover"]})
                page.wait_for_timeout(400)
                hovered = paper()
                for what, seen in (("a brief long press", pressed), ("a :hover that stays", hovered)):
                    assert seen == rest, (name, what, rest, seen)

                assert not errors, errors
                results[f"touch-{name}"] = {"rest": rest["filter"], "hover": hovered["filter"], "focus": focused["filter"]}
                context.close()
        finally:
            browser.close()
    print(results)
    print("PASS board-corner-browser")


if __name__ == "__main__":
    main()
