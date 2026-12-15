"""Run after npm run build: python test/dark-yellow-browser.py. Synthetic Joplin bridge only.

#73 (mrjo118, 14 Dec): on the dark theme the solid yellow of a chosen chip ("✓ All") and the yellow edge under "Take a note..."
stood out too much. In dark the chosen chip now has the web app's "selected" blue with yellow text and keeps its checkmark and
bold weight, and the edge under a panel (new note, drawing, paper drawer intro, Ask, back to top) is the yellow mixed 40% into
the page. Light stays exactly as it was. Dark comes either from the system (prefers-color-scheme) or from Joplin's own theme
(--joplin-background-color, which sets data-theme); both are checked, and a light Joplin theme on a dark system stays light."""
import json
import mimetypes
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


def rgb(text):
    inside = text[text.index("(") + 1:text.index(")")]
    return tuple(round(float(v)) for v in inside.split(",")[:3])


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
                context.close()
        finally:
            browser.close()
    print("dark-yellow: all", len(modes), "modes as expected")


if __name__ == "__main__":
    main()
