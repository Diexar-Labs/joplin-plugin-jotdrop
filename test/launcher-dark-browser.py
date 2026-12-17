"""Run after npm run build: python test/launcher-dark-browser.py. Synthetic Joplin bridge only.

#73 (mrjo118, 17 Dec): the start card behind the puzzle button on a phone was a light paper card with a bright yellow edge,
also on Joplin's dark theme. In dark it now looks like the board's own panels ("Take a note..."): the dark panel colour, a
light border, the quiet yellow edge, and the button has the "selected" blue with yellow text, like the main buttons on the
board. The tape stays as on a pinned card. Light stays exactly as it was. Dark comes either from the system
(prefers-color-scheme) or from Joplin's own theme (--joplin-background-color, which sets data-theme). On a phone Joplin adds
its theme as a <style> in <body> after the page loads, and the script may run before the HTML, so both are what this does."""
import mimetypes
import re
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]

# The panel as src/index.ts builds it; the script in <head>, so it runs before the HTML is there.
HTML = re.search(r"setHtml\(panel, '([^']*)'\)", (ROOT / "src/index.ts").read_text(encoding="utf-8")).group(1)

READ = """() => {
  const style = (el, pseudo) => { const s = getComputedStyle(el, pseudo); return { bg: s.backgroundColor, color: s.color, border: s.borderTopColor, shadow: s.boxShadow, weight: s.fontWeight }; };
  const card = document.querySelector('.jd-launch-card');
  return { theme: document.documentElement.dataset.theme || '', page: getComputedStyle(document.querySelector('.jd-launch')).backgroundColor,
    card: style(card), tape: style(card, '::before'), title: style(card.querySelector('h1')), button: style(document.getElementById('jd-open')) };
}"""


def rgb(text):
    inside = text[text.index("(") + 1:text.index(")")]
    return tuple(round(float(v)) for v in inside.split(",")[:3])


def colours(text):
    """Every rgb()/rgba() colour in a computed value such as a box shadow."""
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
    assert 'id="jd-open"' in HTML, HTML

    def serve(route):
        path = urlparse(route.request.url).path
        if path == "/":
            route.fulfill(content_type="text/html; charset=utf-8", body=f'<html><head><meta charset="utf-8"><link rel="stylesheet" href="/dist/launcher.css"><script src="/dist/launcher.js"></script></head><body>{HTML}</body></html>')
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
    amber, paper, navy, cream = (244, 196, 88), (255, 244, 202), (20, 33, 61), (251, 248, 241)
    panel, edge, lift, selected = (22, 33, 58), (211, 217, 230), (106, 92, 58), (34, 50, 90)
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge")
        try:
            for name, (scheme, joplin, look) in modes.items():
                context = browser.new_context(viewport={"width": 360, "height": 740}, color_scheme=scheme)
                page = context.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.route("http://jotdrop.test/**", serve)
                page.add_init_script("window.webviewApi = { postMessage() {} };")
                page.goto("http://jotdrop.test/", wait_until="networkidle")
                if joplin:
                    # As Joplin on a phone does: its theme arrives as a <style> in <body> after the page loads.
                    page.evaluate("(c) => { const s = document.createElement('style'); s.textContent = `:root { --joplin-background-color: ${c}; }`; document.body.append(s); }", joplin)
                page.wait_for_timeout(200)
                got = page.evaluate(READ)
                assert not errors, (name, errors)
                card, tape, title, button = got["card"], got["tape"], got["title"], got["button"]
                if joplin:
                    assert got["theme"] == look, (name, "Joplin's theme sets data-theme", got["theme"])
                    assert rgb(got["page"]) == rgb("rgb(" + ",".join(str(int(joplin[i:i + 2], 16)) for i in (1, 3, 5)) + ")"), (name, "the page is Joplin's background", got["page"])
                assert colours(tape["bg"]) == [amber] and abs(float(re.findall(r"[\d.]+", tape["bg"])[3]) - .7) < .01, (name, "the tape stays as it was", tape)
                assert int(button["weight"]) >= 600, (name, "the button stays bold", button)
                if look == "light":
                    assert got["theme"] in ("", "light"), (name, got["theme"])
                    if not joplin:
                        assert rgb(got["page"]) == cream, (name, "light page unchanged", got["page"])
                    assert rgb(card["bg"]) == paper and rgb(card["border"]) == navy and rgb(card["color"]) == navy, (name, "light card unchanged", card)
                    assert colours(card["shadow"]) == [amber], (name, "light card edge unchanged", card)
                    assert rgb(title["color"]) == navy, (name, "light title unchanged", title)
                    assert rgb(button["bg"]) == navy and rgb(button["color"]) == cream, (name, "light button unchanged", button)
                else:
                    if not joplin:
                        assert rgb(got["page"]) == (14, 22, 38), (name, "dark page without Joplin's colour is the board's dark page", got["page"])
                    page_rgb = rgb(got["page"])
                    assert rgb(card["bg"]) == panel and rgb(card["border"]) == edge and rgb(card["color"]) == cream, (name, "dark card: the board's panel", card)
                    assert colours(card["shadow"]) == [lift], (name, "dark card edge is the quiet yellow", card)
                    assert rgb(title["color"]) == cream, (name, "dark title light", title)
                    assert rgb(button["bg"]) == selected and rgb(button["color"]) == amber, (name, "dark button: selected blue with yellow text", button)
                    text, words = contrast(rgb(button["color"]), rgb(button["bg"])), contrast(cream, panel)
                    assert text >= 4.5 and words >= 4.5, (name, "button text and card text readable", text, words)
                    assert rgb(button["bg"]) != rgb(card["bg"]), (name, "the button stands apart from the card", button, card)
                    quiet, loud = contrast(lift, page_rgb), contrast(amber, page_rgb)
                    assert quiet < loud / 2, (name, "the edge is far quieter", quiet, loud)
                    print(f"{name}: card text {words:.1f}:1, button text {text:.1f}:1; edge {quiet:.1f}:1 against the page (was {loud:.1f}:1)")
                context.close()
        finally:
            browser.close()
    print("launcher-dark: all", len(modes), "modes as expected")


if __name__ == "__main__":
    main()
