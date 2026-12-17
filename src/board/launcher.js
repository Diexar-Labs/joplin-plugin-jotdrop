// Mobile panel: one button that opens the board. Delegated, because the script may load before the HTML.
document.addEventListener('click', (event) => {
  if (event.target.closest && event.target.closest('#jd-open')) webviewApi.postMessage({ type: 'open' });
});

// Dark or light as Joplin's theme, with the same test as the board (board.js, applyTheme). Joplin adds its theme after the
// page loads (on a phone as a <style> in <body>), and <body> may not be there yet, so watch the whole document.
function applyTheme() {
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--joplin-background-color').trim();
  let rgb = null;
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(raw);
  if (hex) {
    const v = hex[1].length === 3 ? hex[1].replace(/./g, '$&$&') : hex[1];
    rgb = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16));
  } else {
    const m = /rgba?\(([^)]+)\)/.exec(raw);
    if (m) rgb = m[1].split(',').slice(0, 3).map((n) => parseFloat(n));
  }
  if (rgb) document.documentElement.dataset.theme = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] < 128 ? 'dark' : 'light';
}
applyTheme();
new MutationObserver(applyTheme).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
document.addEventListener('load', applyTheme, true);
