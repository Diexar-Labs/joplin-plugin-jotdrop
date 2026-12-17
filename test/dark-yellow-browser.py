"""Run after npm run build: python test/dark-yellow-browser.py. Synthetic Joplin bridge only.

#73 (mrjo118, 14 Dec): on the dark theme the solid yellow of a chosen chip ("✓ All") and the yellow edge under "Take a note..."
stood out too much. In dark the chosen chip now has the web app's "selected" blue with yellow text and keeps its checkmark and
bold weight, and the edge under a panel (new note, drawing, paper drawer intro, Ask, back to top) is the yellow mixed 40% into
the page. Light stays exactly as it was. Dark comes either from the system (prefers-color-scheme) or from Joplin's own theme
(--joplin-background-color, which sets data-theme); both are checked, and a light Joplin theme on a dark system stays light.

#73 (mrjo118, 17 Dec): the bright yellow was still on buttons and borders in dark. Yellow text is fine, so in dark:
- the shadow under a card under the pointer or with keyboard focus is the same quiet yellow as the panel edges;
- the focus outline (the border round the open notebook menu after a click) and the outline on a link or file chip under the
  pointer are the yellow mixed 60% into the page: still at least 3:1 against the page and a panel, far below the 11:1 it was;
- the main buttons (Save and Discard in the drawing window, Open settings, Save and the rest in Ask JotDrop) and the chosen
  pen colour and size look like a chosen chip: the "selected" blue with yellow text, and the chosen ones keep their checkmark."""
import json
import mimetypes
import re
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]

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

READ = """() => {
  const style = (el) => { const s = getComputedStyle(el); return { bg: s.backgroundColor, color: s.color, border: s.borderTopColor, weight: s.fontWeight, shadow: s.boxShadow, text: el.textContent.trim() }; };
  const chips = [...document.querySelectorAll('.jd-chip')].filter((c) => c.getAttribute('aria-pressed') !== null && !c.classList.contains('jd-archive'));
  const on = chips.find((c) => c.getAttribute('aria-pressed') === 'true');
  const off = chips.find((c) => c.getAttribute('aria-pressed') === 'false');
  const panels = {};
  for (const name of ['jd-compose', 'jd-totop', 'jd-draw', 'jd-paper-intro', 'jd-ask']) {
    let el = document.querySelector('.' + name);
    if (!el) { el = document.createElement('div'); el.className = name; el.dataset.probe = '1'; document.body.append(el); }
    panels[name] = getComputedStyle(el).boxShadow;
    if (el.dataset.probe) el.remove();
  }
  return { theme: document.documentElement.dataset.theme || '', page: getComputedStyle(document.body).backgroundColor, on: on && style(on), off: off && style(off), panels };
}"""

# The buttons as the drawing window and Ask JotDrop build them (board.js, ask.js), inside the parents their rules need.
PROBES = """() => {
  const box = document.createElement('div');
  box.id = 'jd-probes';
  box.innerHTML = `
    <div class="jd-draw-head-actions"><button type="button" class="jd-draw-save">Save</button></div>
    <div class="jd-draw-ask-actions"><button type="button" class="jd-draw-ask-yes">Discard</button></div>
    <div class="jd-draw-row"><button type="button" role="radio" aria-checked="true" id="pen-on"><span class="jd-draw-check">✓</span> Black</button>
      <button type="button" role="radio" aria-checked="false" id="pen-off">Blue</button>
      <button type="button" aria-pressed="true" id="size-on"><span class="jd-draw-check">✓</span> Medium</button></div>
    <div class="jd-ask"><button type="button" class="jd-ask-primary" id="ask-primary">Open settings</button></div>
    <div class="jd-files"><a class="link-chip" id="link-chip" href="#x"><span class="link-chip-label">example.com</span></a>
      <button type="button" class="file-chip" id="file-chip"><span class="file-chip-name">a.pdf</span></button></div>`;
  document.getElementById('jotdrop-root').prepend(box);
}"""

READ_PROBES = """() => {
  const style = (el) => { const s = getComputedStyle(el); return { bg: s.backgroundColor, color: s.color, border: s.borderTopColor, shadow: s.boxShadow, weight: s.fontWeight, text: el.textContent.trim() }; };
  const q = (sel) => document.querySelector('#jd-probes ' + sel);
  return { save: style(q('.jd-draw-save')), discard: style(q('.jd-draw-ask-yes')), ask: style(q('.jd-ask-primary')),
    penOn: style(q('#pen-on')), penOff: style(q('#pen-off')), sizeOn: style(q('#size-on')), surface: getComputedStyle(q('.jd-ask')).backgroundColor };
}"""


def rgb(text):
    inside = text[text.index("(") + 1:text.index(")")]
    return tuple(round(float(v)) for v in inside.split(",")[:3])


def colours(text):
    """Every rgb()/rgba() colour in a computed value such as a filter or a box shadow."""
    return [tuple(round(float(v)) for v in m.split(",")[:3]) for m in re.findall(r"rgba?\(([^)]*)\)", text)]


def luminance(c):
    def part(v):
        v /= 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (part(v) for v in c)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
    la, lb = sorted((luminance(a), luminance(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def main():
    cards = [{"id": f"n{i}", "title": f"Note {i}", "color": "default", "tags": ["a"] if i == 0 else [], "pinned": False, "archived": False, "updated": 1, "rank": 100 - i, "folderId": "h"} for i in range(4)]
    data = {"locale": "en", "platform": "mobile", "cards": cards, "folders": [{"id": "h", "title": "Home"}], "boardFolder": "h", "drawers": [], "scroll": None, "view": None}

    def serve(route):
        path = urlparse(route.request.url).path
        if path == "/":
            route.fulfill(content_type="text/html; charset=utf-8", body='<html><head><meta charset="utf-8"><link rel="stylesheet" href="/dist/board.css"></head><body><div id="jotdrop-root"></div><script src="/dist/board.js"></script></body></html>')
        else:
            file = (ROOT / path.lstrip("/")).resolve()
            assert file.is_relative_to(ROOT)
            route.fulfill(path=str(file), content_type=(mimetypes.guess_type(str(file))[0] or "application/octet-stream") + "; charset=utf-8")

    # name: (system colour scheme, Joplin's background colour or None, expected look)
    modes = {
        "light system": ("light", None, "light"),
        "dark system": ("dark", None, "dark"),
        "Joplin dark theme on a light system": ("light", "#1d2024", "dark"),
        "Joplin light theme on a dark system": ("dark", "#ffffff", "light"),
    }
    amber, blue, white, selected, lift = (244, 196, 88), (49, 95, 180), (255, 255, 255), (34, 50, 90), (106, 92, 58)
    ink, focus = (20, 33, 61), (152, 126, 68)
    seen = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge")
        try:
            for name, (scheme, joplin, look) in modes.items():
                context = browser.new_context(viewport={"width": 360, "height": 740}, color_scheme=scheme)
                page = context.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.route("http://jotdrop.test/**", serve)
                page.add_init_script(BRIDGE.replace("DATA", json.dumps(data)))
                page.goto("http://jotdrop.test/", wait_until="networkidle")
                page.locator(".note-card").first.wait_for()
                if joplin:
                    # As Joplin does: its theme arrives as a stylesheet in <head> after the page loads.
                    page.add_style_tag(content=f":root {{ --joplin-background-color: {joplin}; }}")
                page.wait_for_timeout(200)
                got = page.evaluate(READ)
                seen[name] = got
                assert not errors, (name, errors)
                on, off = got["on"], got["off"]
                assert on and off, (name, "a chosen and an unchosen chip", got)
                assert on["text"].startswith("✓"), (name, "the chosen chip keeps its checkmark", on)
                assert int(on["weight"]) >= 600, (name, "the chosen chip stays bold", on)
                page_rgb = rgb(got["page"])
                if joplin:
                    assert got["theme"] == look, (name, "Joplin's theme sets data-theme", got["theme"])
                if look == "light":
                    assert got["theme"] in ("", "light"), (name, got["theme"])
                    assert rgb(on["bg"]) == blue and rgb(on["border"]) == blue and rgb(on["color"]) == white, (name, "light chip unchanged", on)
                    for panel, shadow in got["panels"].items():
                        assert rgb(shadow) == amber, (name, panel, "light edge unchanged", shadow)
                else:
                    assert rgb(on["bg"]) == selected and rgb(on["border"]) == selected and rgb(on["color"]) == amber, (name, "dark chip: selected blue with yellow text", on)
                    for panel, shadow in got["panels"].items():
                        assert rgb(shadow) == lift, (name, panel, "dark edge is the quiet yellow", shadow)
                    text = contrast(rgb(on["color"]), rgb(on["bg"]))
                    assert text >= 4.5, (name, "chip text readable", text)
                    assert rgb(off["bg"]) != rgb(on["bg"]) and rgb(off["color"]) != rgb(on["color"]), (name, "chosen and unchosen differ", on, off)
                    quiet, loud = contrast(lift, page_rgb), contrast(amber, page_rgb)
                    assert 2 <= quiet < loud / 2, (name, "the edge is still there but far quieter", quiet, loud)
                    print(f"{name}: chip text {text:.1f}:1 on its background; edge {quiet:.1f}:1 against the page (was {loud:.1f}:1); "
                          f"solid chip area was {contrast(amber, page_rgb):.1f}:1 against the page, now {contrast(selected, page_rgb):.1f}:1")

                # 17 Dec: the five places in mrjo118's screenshots, and the other yellow outlines.
                card = page.locator(".note-card").first
                card.hover()
                page.wait_for_timeout(400)
                hovered = card.evaluate("(e) => getComputedStyle(e.querySelector('.card-paper')).filter")
                page.mouse.move(1, 1)
                card.evaluate("(e) => e.focus({ focusVisible: true })")
                page.wait_for_timeout(400)
                focused = card.evaluate("(e) => getComputedStyle(e.querySelector('.card-paper')).filter")
                card.evaluate("(e) => e.blur()")
                menu = page.locator("select.jd-folder")
                assert menu.count() == 1, (name, "the notebook menu is there")
                box = menu.bounding_box()
                page.mouse.click(box["x"] + 20, box["y"] + box["height"] / 2)
                page.wait_for_timeout(200)
                ring = menu.evaluate("(e) => ({ visible: e.matches(':focus-visible'), colour: getComputedStyle(e).outlineColor, style: getComputedStyle(e).outlineStyle })")
                page.keyboard.press("Escape")
                menu.evaluate("(e) => e.blur()")
                assert ring["visible"] and ring["style"] == "solid", (name, "a click on the notebook menu shows the focus outline, as in Joplin", ring)
                page.evaluate(PROBES)
                outlines = {}
                for chip in ("link-chip", "file-chip"):
                    page.locator("#" + chip).hover()
                    outlines[chip] = page.locator("#" + chip).evaluate("(e) => getComputedStyle(e).outlineColor")
                page.mouse.move(1, 1)
                probe = page.evaluate(READ_PROBES)
                primaries = {"Save (drawing)": probe["save"], "Discard (drawing)": probe["discard"], "Open settings (Ask)": probe["ask"]}
                chosen = {"pen colour": probe["penOn"], "pen size": probe["sizeOn"]}
                for what, b in {**primaries, **chosen}.items():
                    assert int(b["weight"]) >= 600 or what in chosen, (name, what, "a main button stays bold", b)
                for what, b in chosen.items():
                    assert b["text"].startswith("✓"), (name, what, "the chosen one keeps its checkmark", b)
                if look == "light":
                    assert colours(hovered) == [amber] and colours(focused) == [amber], (name, "light card shadow unchanged", hovered, focused)
                    assert rgb(ring["colour"]) == blue, (name, "light focus outline unchanged", ring)
                    for chip, colour in outlines.items():
                        assert rgb(colour) == blue, (name, chip, "light outline unchanged", colour)
                    for what, b in primaries.items():
                        assert rgb(b["bg"]) == blue and rgb(b["border"]) == blue and rgb(b["color"]) == white, (name, what, "light button unchanged", b)
                    for what, b in chosen.items():
                        assert rgb(b["bg"]) == white and rgb(b["border"]) == blue and colours(b["shadow"]) == [blue] and rgb(b["color"]) == ink, (name, what, "light chosen pen unchanged", b)
                else:
                    assert colours(hovered) == [lift] and colours(focused) == [lift], (name, "dark card shadow is the quiet yellow of the panel edges", hovered, focused)
                    assert rgb(ring["colour"]) == focus, (name, "dark focus outline is the quieter yellow", ring)
                    for chip, colour in outlines.items():
                        assert rgb(colour) == focus, (name, chip, "dark chip outline is the quieter yellow", colour)
                    for what, b in {**primaries, **chosen}.items():
                        assert rgb(b["bg"]) == selected and rgb(b["border"]) == selected and rgb(b["color"]) == amber, (name, what, "dark: selected blue with yellow text", b)
                        assert amber not in colours(b["shadow"]), (name, what, "no bright yellow edge", b)
                    assert rgb(probe["penOff"]["bg"]) != selected, (name, "a pen colour that is not chosen looks different", probe["penOff"])
                    surface = rgb(probe["surface"])
                    seen_page, seen_panel = contrast(focus, page_rgb), contrast(focus, surface)
                    assert seen_page >= 3 and seen_panel >= 3, (name, "the focus outline stays easy to see", seen_page, seen_panel)
                    assert seen_page < contrast(amber, page_rgb) / 2, (name, "and far quieter than the bright yellow", seen_page)
                    print(f"{name}: focus outline {seen_page:.1f}:1 against the page and {seen_panel:.1f}:1 against a panel (was "
                          f"{contrast(amber, page_rgb):.1f}:1 and {contrast(amber, surface):.1f}:1); button text {contrast(amber, selected):.1f}:1")
                assert not errors, (name, errors)
                context.close()
        finally:
            browser.close()
    print("dark-yellow: all", len(modes), "modes as expected")


if __name__ == "__main__":
    main()
