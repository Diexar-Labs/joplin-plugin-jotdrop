import kinds from './cloud-shared/filekinds.json' with { type: 'json' };

// Attached files on a card, like the website, Obsidian and Android. No Joplin API in here, so it can be tested on its own.
// A Joplin attachment is a resource, linked as [name](:/<id>) or ![name](:/<id>). Photos show as covers;
// audio shows as a player on native boards and as a file chip on Joplin Web.

const RESOURCE_LINK = /!?\[([^\]]*)\]\(:\/([0-9a-fA-F]{32})[^)]*\)/g;

const extensionOf = (name) => /\.([^./\\]+)$/.exec(String(name || ''))?.[1].toLowerCase() || '';

/** image, audio, video, pdf or file: the one list every JotDrop app uses (cloud/shared/filekinds.json). */
export function fileKind(name) {
  const extension = extensionOf(name);
  for (const kind of ['image', 'audio', 'video', 'pdf']) if (Object.prototype.hasOwnProperty.call(kinds[kind], extension)) return kind;
  return 'file';
}

/** Every link to a resource or note in [body], in order: { link, id, text }. A link to a note is sorted out by its lookup. */
export function resourceLinks(body) {
  return [...String(body || '').matchAll(RESOURCE_LINK)].map((m) => ({ link: m[0], id: m[2].toLowerCase(), text: m[1] }));
}

// The same link without "!": [name](:/<id>), where a sound can be. The "!" is checked by soundLinks, not by a lookbehind:
// Safari before iOS 16.4 cannot load a script with one, and Joplin's mobile app runs plugins in a web view.
const PLAIN_LINK = /\[[^\]]*\]\(:\/([0-9a-fA-F]{32})[^)]*\)/g;

/**
 * Every resource link in [body] with no "!" right before it, in order: { link, id }. After a link with a "!" the
 * search goes on one character further, as a lookbehind would, so [y](:/<id>) in "![x [y](:/<id>)" is still found.
 */
export function soundLinks(body) {
  const text = String(body || ''), re = new RegExp(PLAIN_LINK.source, 'g'), found = [];
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (text[m.index - 1] === '!') re.lastIndex = m.index + 1;
    else found.push({ link: m[0], id: m[1] });
  }
  return found;
}

/**
 * The chip for a resource (fields id, title, mime, file_extension, size), or null for a photo or a sound by default.
 * The name is the resource's file name, as Joplin shows it; the size only once the file is on this device.
 */
export function fileChip(resource, linkText = '', includeAudio = false) {
  const name = String(resource.title || linkText || `file.${resource.file_extension || 'bin'}`);
  const kind = fileKind(resource.file_extension ? `.${resource.file_extension}` : name);
  const mime = String(resource.mime || '');
  const audio = mime.startsWith('audio/');
  if (kind === 'image' || mime.startsWith('image/')) return null;
  if ((kind === 'audio' || audio) && (!includeAudio || !audio)) return null;
  return { id: String(resource.id), name, kind: audio ? 'audio' : kind, size: Number(resource.size) > 0 ? Number(resource.size) : 0,
    ...(audio ? { audio: true } : {}) };
}

/** Like the website's file chips. */
export function sizeText(bytes) {
  return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MiB` : `${Math.max(1, Math.ceil(bytes / 1024))} KiB`;
}
