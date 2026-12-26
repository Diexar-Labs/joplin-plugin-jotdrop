import { cellPlain, noteUrls, previewLines, urlHost } from './note.js';
import { cardPreview, tagOnly } from './card-preview.js';
import { cardTable } from '../cloud-shared/format-dom.mjs';
import { planMove, sortCards } from './order.js';
import { drawingFileName, read as readDrawing } from '../cloud-shared/drawing.mjs';
import { createDrawingEditor } from '../cloud-shared/drawing-editor.mjs';
import { DEFAULT_WARN, INTRO, PAPER_DRAWER, WARN_OPTIONS, drawerName, expiresBadge, inDrawer, isPaperDrawer, shortDate, warnReminder } from '../cloud-shared/paper.mjs';
import { createAsk } from './ask.js';
import { createDuplicates } from './duplicates.js';
import { isAdvancedSearch } from './search.js';
import { formatIn, formatsIn, linkEdit, listKeys, replaceIn } from './compose-text.js';
import { fileKind, sizeText } from '../fileChips.mjs';
import { createCoverFilePolicy } from './cover-source.js';

const PAGE = 60;
const COLOR_KEYS = ['default', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink', 'brown', 'gray'];
const STRINGS = {
  en: {
    tableMore: (columns, rows) => [columns ? `+${columns} ${columns === 1 ? 'column' : 'columns'}` : '', rows ? `+${rows} ${rows === 1 ? 'row' : 'rows'}` : ''].filter(Boolean).join(' · '),
    checkedItems: (n) => `+${n} checked ${n === 1 ? 'item' : 'items'}`, moreTasks: (more, checked) => checked ? `+${more + checked} more (${checked} checked)` : `+${more} more`,
    search: 'Search your notes', searchIn: (n) => `Search ${n === 1 ? '1 note' : `${n} notes`}`, allNotebooks: 'All notebooks', allTags: 'All', takeNote: 'Take a note…', title: 'Title',
    clearSearch: 'Clear search', showMoreTags: (n) => `Show ${n} more ${n === 1 ? 'tag' : 'tags'}`, showFewerTags: 'Show fewer tags', fewerTags: 'Less', moreTagsOnCard: (names) => `More tags: ${names}`,
    todoCheck: 'Mark to-do as done', todoUncheck: 'Mark to-do as not done',
    formatting: 'Formatting', options: 'Options for this note',
    formats: { checklist: 'Checklist', bullet: 'Bulleted list', ordered: 'Numbered list', indent: 'Indent', outdent: 'Outdent', bold: 'Bold', italic: 'Italic', heading: 'Heading', highlight: 'Highlight', strike: 'Strikethrough', quote: 'Quote', code: 'Code', rule: 'Dividing line', table: 'Table' },
    moreFormats: 'More formatting', link: 'Insert link', linkAddress: 'Web address', attach: 'Attach file', removeFile: (name) => `Remove ${name}`,
    colorIs: (name) => `Color: ${name}`, tags: 'Tags', tagsAre: (names) => `Tags: ${names}`, tagsHint: 'Tags, with a comma between them', set: 'Done',
    partlySaved: 'The note is saved, but not everything you chose for it. Check its color, reminder, drawer and tags.',
    close: 'Close', savesTo: 'Saves to', pinned: 'Pinned', others: 'Others', pin: 'Pin', unpin: 'Unpin', color: 'Color',
    noNotes: 'No notes yet. Take your first note above.', noMatch: 'No notes match.', empty: 'Empty note', image: 'Image',
    changed: 'This checklist changed in the meantime. The board shows the latest version again.', failed: 'That did not work. Please try again.',
    saved: 'Note saved', due: 'Due', overdue: 'Overdue', notes: (n) => (n === 1 ? '1 note' : `${n} notes`),
    cloudOff: 'JotDrop Cloud', cloudOn: '✓ Cloud', cloudProblem: '⚠ Cloud', cloudTitle: 'Bring in notes from the JotDrop app',
    phoneCard: { title: 'Get JotDrop on your Android phone', text: 'Share a link from any app, speak a note or take a photo of a text, and find it here in Joplin. It comes in through JotDrop Cloud, one way: notes you make in Joplin stay in Joplin. The app is free. Every app or browser you connect to JotDrop Cloud counts as one device, and how many sync depends on your plan.', get: 'Get it on Google Play', close: "Don't show again" },
    archive: 'Archive', unarchive: 'Back to the board', archived: 'Note archived', unarchived: 'Note back on the board', archiveView: 'Archive', archiveEmpty: 'Nothing in the archive.',
    undo: 'Undo', undone: 'Undone', pinnedNote: 'Note pinned', unpinnedNote: 'Note unpinned',
    remind: 'Remind me', laterToday: 'Later today', tomorrow: 'Tomorrow', nextWeek: 'Next week', pickTime: 'Pick a date and time', setReminder: 'Set reminder', removeReminder: 'Remove reminder', reminderAndroid: 'Allow notifications for Joplin in your phone settings, or this reminder stays silent.',
    colors: ['Default', 'Red', 'Orange', 'Yellow', 'Cream', 'Slate blue', 'Blue', 'Purple', 'Pink', 'Brown', 'Gray'],
    drawing: 'Drawing', tools: 'More', newDrawing: 'New drawing', editDrawing: 'Edit drawing', drawingSaved: 'Drawing saved', drawingDesktop: 'Drawing works in Joplin on the desktop for now.',
    drawLabels: {},
    paperDrawer: 'Paper drawer', newDrawer: 'New drawer', newDrawerName: 'Name of the new drawer', newDrawerPlaceholder: 'For example Work', create: 'Create',
    drawer: 'Drawer', expiresOn: 'Expires on', warnMe: 'Warn me', warnNone: 'No warning',
    warn: { '1w': '1 week before', '1m': '1 month before', '2m': '2 months before', '3m': '3 months before' },
    warnHint: 'A warning replaces this note\'s reminder.', save: 'Save', takeOut: 'Take out of the drawer', paperSaved: 'Saved in the paper drawer', tookOut: 'Taken out of the paper drawer',
    expires: (d) => `Expires ${d}`, expired: (d) => `Expired ${d}`, tipClose: 'Close this tip', toTop: 'Back to the top',
    intro: { title: INTRO.title, lead: INTRO.lead, points: INTRO.points.map((p) => p.text), phone: INTRO.phone },
    share: 'Share by link', loading: 'Loading…', shareKind: 'Share', copyKind: 'Send a copy (read only)', listKind: 'Share a live list (people can tick items)', noChecklist: 'This note has no checklist.',
    explainCopy: 'Anyone with the link can read a copy of this note\'s text, without an account. Photos and other attachments stay behind. Later changes to the note are not in the copy.',
    explainList: 'Anyone with the link can tick items and add items, without an account, and gives a name so you see who did what. Their ticks come into this note while Joplin is open on this computer, and what you tick goes to the list. Photos and other attachments stay behind.',
    worksFor: 'Link works for', days: { 1: '1 day', 7: '7 days', 30: '30 days', 0: 'Until I remove it' }, make: 'Make link', making: 'Encrypting and sending…',
    made: 'Send this link yourself. It holds the key, so we never see it.', linkField: 'Link', copy: 'Copy', copied: 'Link copied.',
    yourLinks: 'Your links', remove: 'Remove', endLink: 'End link', gone: 'The link no longer works.', untitled: 'Untitled note',
    ends: (d) => `Ends ${d}`, untilRemoved: 'Until you remove it', live: (ends, updated) => `Live list, ${ends ? `ends ${ends}` : 'until you end it'}, updated ${updated}`, notHere: 'note not found in this Joplin',
    ticked: (by, item) => `✓ ${by} ticked "${item}"`, addedItem: (by, item) => `${by} added "${item}"`, justNow: 'just now', minAgo: (n) => `${n} min. ago`, hrAgo: (n) => `${n} hr. ago`,
    connectFirst: 'Connect JotDrop Cloud first. Then you can share a note by link.', plusSite: 'JotDrop Plus on the website', liveBadge: 'Live list link',
    openFile: (name) => `Open ${name}`, moreFiles: (n) => (n === 1 ? '+ 1 file' : `+ ${n} files`),
    ask: 'Ask JotDrop', askTitle: 'Ask JotDrop: AI with your own key', askNote: 'Ask JotDrop about this note…', dup: 'Find duplicates', dupTitle: 'Find duplicate notes on this device, without AI', summarize: 'Summarize with AI',
    transcribe: 'Transcribe with AI', readPhoto: 'Read photo with AI', receipt: 'Receipt to Paper drawer…',
  },
  nl: {
    tableMore: (columns, rows) => [columns ? `+${columns} ${columns === 1 ? 'kolom' : 'kolommen'}` : '', rows ? `+${rows} ${rows === 1 ? 'rij' : 'rijen'}` : ''].filter(Boolean).join(' · '),
    checkedItems: (n) => `+${n} ${n === 1 ? 'afgevinkt item' : 'afgevinkte items'}`, moreTasks: (more, checked) => checked ? `+${more + checked} meer (${checked} afgevinkt)` : `+${more} meer`,
    search: 'Zoek in je notities', searchIn: (n) => `Zoek in ${n === 1 ? '1 notitie' : `${n} notities`}`, allNotebooks: 'Alle notitieboeken', allTags: 'Alles', takeNote: 'Maak een notitie…', title: 'Titel',
    clearSearch: 'Zoekopdracht wissen', showMoreTags: (n) => `Toon nog ${n} ${n === 1 ? 'label' : 'labels'}`, showFewerTags: 'Toon minder labels', fewerTags: 'Minder', moreTagsOnCard: (names) => `Meer labels: ${names}`,
    todoCheck: 'Taak als klaar markeren', todoUncheck: 'Taak als niet klaar markeren',
    formatting: 'Opmaak', options: 'Opties voor deze notitie',
    formats: { checklist: 'Checklist', bullet: 'Lijst met punten', ordered: 'Genummerde lijst', indent: 'Inspringen', outdent: 'Terugspringen', bold: 'Vet', italic: 'Schuin', heading: 'Kop', highlight: 'Markeren', strike: 'Doorhalen', quote: 'Citaat', code: 'Code', rule: 'Scheidingslijn', table: 'Tabel' },
    moreFormats: 'Meer opmaak', link: 'Link invoegen', linkAddress: 'Webadres', attach: 'Bestand toevoegen', removeFile: (name) => `${name} weghalen`,
    colorIs: (name) => `Kleur: ${name}`, tags: 'Labels', tagsAre: (names) => `Labels: ${names}`, tagsHint: 'Labels, met een komma ertussen', set: 'Klaar',
    partlySaved: 'De notitie is bewaard, maar niet alles wat je erbij koos. Kijk de kleur, herinnering, la en labels na.',
    close: 'Sluiten', savesTo: 'Komt in', pinned: 'Vastgezet', others: 'Overige', pin: 'Vastzetten', unpin: 'Losmaken', color: 'Kleur',
    noNotes: 'Nog geen notities. Maak hierboven je eerste notitie.', noMatch: 'Geen notities gevonden.', empty: 'Lege notitie', image: 'Afbeelding',
    changed: 'Deze checklist is intussen veranderd. Het bord toont weer de nieuwste versie.', failed: 'Dat lukte niet. Probeer het nog eens.',
    saved: 'Notitie bewaard', due: 'Klaar op', overdue: 'Te laat', notes: (n) => (n === 1 ? '1 notitie' : `${n} notities`),
    cloudOff: 'JotDrop Cloud', cloudOn: '✓ Cloud', cloudProblem: '⚠ Cloud', cloudTitle: 'Notities uit de JotDrop-app binnenhalen',
    phoneCard: { title: 'Zet JotDrop ook op je Android-telefoon', text: 'Deel een link vanuit elke app, spreek een notitie in of maak een foto van een tekst, en vind het hier in Joplin terug. Het komt binnen via JotDrop Cloud, in één richting: notities die je in Joplin maakt, blijven in Joplin. De app is gratis. Elke app of browser die je aan JotDrop Cloud koppelt telt als één apparaat, en hoeveel er synchroniseren, hangt af van je abonnement.', get: 'Haal hem op Google Play', close: 'Niet meer tonen' },
    archive: 'Archiveren', unarchive: 'Terug op het bord', archived: 'Notitie gearchiveerd', unarchived: 'Notitie staat weer op het bord', archiveView: 'Archief', archiveEmpty: 'Niets in het archief.',
    undo: 'Ongedaan maken', undone: 'Ongedaan gemaakt', pinnedNote: 'Notitie vastgezet', unpinnedNote: 'Notitie losgemaakt',
    remind: 'Herinner me', laterToday: 'Later vandaag', tomorrow: 'Morgen', nextWeek: 'Volgende week', pickTime: 'Kies datum en tijd', setReminder: 'Herinnering zetten', removeReminder: 'Herinnering weghalen', reminderAndroid: 'Sta meldingen voor Joplin toe in je telefooninstellingen, anders blijft deze herinnering stil.',
    colors: ['Standaard', 'Rood', 'Oranje', 'Geel', 'Crème', 'Leiblauw', 'Blauw', 'Paars', 'Roze', 'Bruin', 'Grijs'],
    drawing: 'Tekening', tools: 'Meer', newDrawing: 'Nieuwe tekening', editDrawing: 'Tekening bewerken', drawingSaved: 'Tekening bewaard', drawingDesktop: 'Tekenen werkt voorlopig in Joplin op de desktop.',
    drawLabels: {
      title: 'Tekening', save: 'Opslaan', cancel: 'Annuleren', canvas: 'Tekenvlak', colors: 'Kleur', widths: 'Dikte',
      black: 'Zwart', blue: 'Blauw', red: 'Rood', green: 'Groen', orange: 'Oranje', purple: 'Paars',
      thin: 'Dun', medium: 'Middel', thick: 'Dik', eraser: 'Gum', undo: 'Ongedaan maken', redo: 'Opnieuw', clear: 'Wissen',
      clearAsk: 'De hele tekening wissen?', discardAsk: 'Deze tekening weggooien?', saving: 'Opslaan…',
    },
    paperDrawer: 'Paper drawer', newDrawer: 'Nieuw laatje', newDrawerName: 'Naam van het nieuwe laatje', newDrawerPlaceholder: 'Bijvoorbeeld Werk', create: 'Maken',
    drawer: 'Laatje', expiresOn: 'Verloopt op', warnMe: 'Waarschuw me', warnNone: 'Geen waarschuwing',
    warn: { '1w': '1 week vooraf', '1m': '1 maand vooraf', '2m': '2 maanden vooraf', '3m': '3 maanden vooraf' },
    warnHint: 'Een waarschuwing vervangt de herinnering van deze notitie.', save: 'Opslaan', takeOut: 'Uit de la halen', paperSaved: 'Bewaard in de Paper drawer', tookOut: 'Uit de Paper drawer gehaald',
    expires: (d) => `Verloopt ${d}`, expired: (d) => `Verlopen ${d}`, tipClose: 'Deze tip sluiten', toTop: 'Terug naar boven',
    intro: {
      title: 'Je papierla', lead: 'Scan een brief, een polis of een paspoort en hij komt hier terecht.',
      points: [
        'De camera zoekt de randen van het papier en trekt het recht, zodat elke scan een nette PDF wordt.',
        'Elk woord op het papier is doorzoekbaar. Typ een polisnummer en het papier komt tevoorschijn.',
        'Staat er een vervaldatum op het papier, dan ziet JotDrop die en biedt aan je een week vooraf te herinneren.',
      ],
      phone: 'Scannen doe je met de JotDrop-app op je telefoon. Je scans verschijnen ook hier.',
    },
    share: 'Delen via link', loading: 'Laden…', shareKind: 'Delen', copyKind: 'Een kopie sturen (alleen lezen)', listKind: 'Een live lijst delen (anderen kunnen afvinken)', noChecklist: 'Deze notitie heeft geen checklist.',
    explainCopy: 'Iedereen met de link kan een kopie van de tekst van deze notitie lezen, zonder account. Foto\'s en andere bijlagen blijven achter. Latere wijzigingen in de notitie staan niet in de kopie.',
    explainList: 'Iedereen met de link kan zonder account afvinken en iets toevoegen, en geeft een naam op zodat je ziet wie wat deed. Hun vinkjes komen in deze notitie zolang Joplin op deze computer openstaat, en wat jij afvinkt gaat naar de lijst. Foto\'s en andere bijlagen blijven achter.',
    worksFor: 'Link werkt', days: { 1: '1 dag', 7: '7 dagen', 30: '30 dagen', 0: 'Tot ik hem weghaal' }, make: 'Link maken', making: 'Versleutelen en versturen…',
    made: 'Stuur deze link zelf door. De sleutel zit in de link, dus wij zien hem nooit.', linkField: 'Link', copy: 'Kopiëren', copied: 'Link gekopieerd.',
    yourLinks: 'Je links', remove: 'Weghalen', endLink: 'Link stoppen', gone: 'De link werkt niet meer.', untitled: 'Notitie zonder titel',
    ends: (d) => `Stopt ${d}`, untilRemoved: 'Tot je hem weghaalt', live: (ends, updated) => `Live lijst, ${ends ? `stopt ${ends}` : 'tot je hem stopt'}, bijgewerkt ${updated}`, notHere: 'notitie niet gevonden in deze Joplin',
    ticked: (by, item) => `✓ ${by} vinkte "${item}" af`, addedItem: (by, item) => `${by} voegde "${item}" toe`, justNow: 'zojuist', minAgo: (n) => `${n} min. geleden`, hrAgo: (n) => `${n} uur geleden`,
    connectFirst: 'Koppel eerst JotDrop Cloud. Daarna kun je een notitie via een link delen.', plusSite: 'JotDrop Plus op de website', liveBadge: 'Live lijstlink',
    openFile: (name) => `${name} openen`, moreFiles: (n) => (n === 1 ? '+ 1 bestand' : `+ ${n} bestanden`),
    ask: 'Vraag JotDrop', askTitle: 'Vraag JotDrop: AI met je eigen sleutel', askNote: 'Vraag JotDrop over deze notitie…', dup: 'Dubbele notities', dupTitle: 'Dubbele notities zoeken op dit apparaat, zonder AI', summarize: 'Samenvatten met AI',
    transcribe: 'Uitschrijven met AI', readPhoto: 'Foto lezen met AI', receipt: 'Bon naar de Paper drawer…',
  },
};

let t = STRINGS.en;
let locale = 'en';
let els = null;
// On a narrow screen the "JotDrop" word and the note count make room (forum 49904, 18 Nov): the count moves into the search box.
let narrow = null;
// A phone, upright or on its side (forum 51337, 18 Nov): Archive, Drawing, Ask JotDrop and the Paper drawer move into a "More" menu.
// A view that is switched on stays visible as a chip, so it is never hidden. Keep the query in step with board.css.
let compact = null;
const COMPACT_QUERY = '(max-width: 599px), (max-height: 520px)';
let noteCount = 0;
let openMenu = null;
let menuAnchor = null;
// The audio player on a card draws its speed menu and, on the desktop, its volume slider itself, so the board cannot see
// them (joplin #52). A player counts as open from a press on it until that press has done its job; the next press
// outside it only closes it, as for our own menus.
let openPlayer = null;
let closingPlayer = false;
let reloadTimer = 0;
let columnsShown = 0;
let lastData = '';
let taskHeightHold = null;
let taskScrollHold = null;
let renderToken = 0;
let appliedOpenRevision = null;
let rememberTimer = 0;
let lastRememberAt = 0;
let viewDirty = false;
let openingCard = false;
let searchToken = 0;
let searchTimer = 0;
let shown = 0;
let order = [];
let loadingMore = false;
let boxes = {};
let drag = null;
let pendingDrag = null;
let dropCard = null;
let swallowClick = false;
// Where to land when the board comes back from a note: { id, top, y, shown }, used once by the first render.
let restore = null;
// The card that was opened, held at its old place while photos load: a photo has no height before that, so the cards
// still move after the board is back (Eric's phone, 21 Nov). { id, top, observer, timer }; the reader's own scrolling ends it.
let held = null;
const HOLD_MS = 5000;
const previews = new Map();
// The task just ticked on a card stays a moment as ☑, then joins "+N checked items" (like Keep).
const TICK_SHOWN_MS = 400;
const MAX_TAG_CHIPS = 4;
let justTicked;
const cardPreviews = new Map();
// `paper` is the open Paper drawer ("paper drawer") or one small drawer ("paper drawer/work"), or ''.
const state = { cloud: null, cards: [], folders: [], drawers: [], paperTipClosed: false, phoneCard: false, showCardDetails: true, showCardImages: true, boardFolder: '', query: '', folderId: '', tag: '', paper: '', archive: false, found: null };
const desktopBoard = () => document.documentElement.dataset.platform === 'desktop';
const boardScroller = () => desktopBoard() ? document.getElementById('jotdrop-root') : (document.scrollingElement || document.documentElement);
const boardViewportBottom = () => desktopBoard() ? boardScroller().getBoundingClientRect().bottom : window.innerHeight;

function restoreBoardScroll(scroller, y, hold = null) {
  if (!hold || taskScrollHold === hold) scroller.scrollTop = y;
}

function holdTaskScroll(id) {
  releaseTaskScroll();
  const scroller = boardScroller();
  const hold = { id, y: scroller.scrollTop, timer: 0, poll: 0, maxTimer: 0 };
  taskScrollHold = hold;
  // WebView may adjust scroll after a focused row moves or the card is replaced.
  // Keep the tap position until the update settles; a new user gesture ends the hold.
  const keep = () => {
    if (taskScrollHold !== hold) return;
    if (scroller.scrollTop !== hold.y) scroller.scrollTop = hold.y;
    hold.poll = setTimeout(keep, 16);
  };
  hold.poll = setTimeout(keep, 16);
  hold.maxTimer = setTimeout(() => { if (taskScrollHold === hold) releaseTaskScroll(); }, 10000);
  return hold;
}

function settleTaskScroll(hold) {
  if (taskScrollHold !== hold) return;
  if (hold.timer) clearTimeout(hold.timer);
  hold.timer = setTimeout(() => { if (taskScrollHold === hold) releaseTaskScroll(); }, 700);
}

function releaseTaskScroll() {
  if (taskScrollHold?.timer) clearTimeout(taskScrollHold.timer);
  if (taskScrollHold?.poll) clearTimeout(taskScrollHold.poll);
  if (taskScrollHold?.maxTimer) clearTimeout(taskScrollHold.maxTimer);
  taskScrollHold = null;
}

function holdTaskCardHeight(id) {
  const scroller = boardScroller();
  const y = scroller.scrollTop;
  // The last column's bottom margin sits outside the grid's measured height. Include it
  // so a folded checklist row cannot reduce the page's scroll range while this card is visible.
  const last = els.grid.lastElementChild;
  const margin = last ? parseFloat(getComputedStyle(last).marginBottom) || 0 : 0;
  const grid = els.grid.getBoundingClientRect();
  const height = last ? last.getBoundingClientRect().bottom - grid.top + margin : grid.height;
  els.grid.style.minHeight = `${Math.max(height, parseFloat(els.grid.style.minHeight) || 0)}px`;
  if (!taskHeightHold) taskHeightHold = new Set();
  taskHeightHold.add(id);
  scroller.scrollTop = y;
}

function releaseTaskHeightHold() {
  if (!taskHeightHold) return;
  taskHeightHold = null;
  els.grid.style.minHeight = '';
}

function releaseTaskHeightIfOffscreen() {
  if (!taskHeightHold) return;
  const scroller = boardScroller();
  const top = desktopBoard() ? scroller.getBoundingClientRect().top : 0;
  const bottom = boardViewportBottom();
  for (const id of taskHeightHold) {
    const card = els.grid.querySelector(`[data-id="${id}"]`);
    if (!card) continue;
    const rect = card.getBoundingClientRect();
    if (rect.bottom > top && rect.top < bottom) return;
  }
  releaseTaskHeightHold();
}

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat()) if (child !== null && child !== undefined && child !== '') el.append(child);
  return el;
}

function icon(path, filled = true) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', path);
  if (!filled) { p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1.6'); }
  svg.append(p);
  return svg;
}
function checkboxIcon(checked) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const box = document.createElementNS(ns, 'rect');
  for (const [key, value] of Object.entries({ x: '3.75', y: '3.75', width: '16.5', height: '16.5', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.5' })) box.setAttribute(key, value);
  svg.append(box);
  if (checked) {
    const tick = document.createElementNS(ns, 'path');
    for (const [key, value] of Object.entries({ d: 'M7 12.5l3.5 3.5L17 8.5', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) tick.setAttribute(key, value);
    svg.append(tick);
  }
  return svg;
}
const PIN = 'M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z';
const PALETTE = 'M12 3a9 9 0 0 0 0 18c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8zm-5.5 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z';
const BELL = 'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z';
const BOX = 'M20.54 5.23l-1.39-1.68C18.88 3.21 18.47 3 18 3H6c-.47 0-.88.21-1.16.55L3.46 5.23C3.17 5.57 3 6.02 3 6.5V19c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6.5c0-.48-.17-.93-.46-1.27zM12 17.5L6.5 12H10v-2h4v2h3.5L12 17.5zM5.12 5l.81-1h12l.94 1H5.12z';
const UNBOX = 'M20.55 5.22l-1.39-1.68C18.88 3.21 18.47 3 18 3H6c-.47 0-.88.21-1.15.55L3.46 5.22C3.17 5.57 3 6.01 3 6.5V19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6.5c0-.49-.17-.93-.45-1.28zM12 9.5l5.5 5.5H14v2h-4v-2H6.5L12 9.5zM5.12 5l.82-1h12l.93 1H5.12z';
const PENCIL = 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z';
// A paper tray for the Paper drawer; the box above already means the Archive here.
const TRAY = 'M19 3H4.99C3.88 3 3.01 3.89 3.01 5L3 19c0 1.1.88 2 1.99 2H19c1.1 0 2-.9 2-2V5c0-1.11-.9-2-2-2zm0 12h-4c0 1.66-1.35 3-3 3s-3-1.34-3-3H4.99V5H19v10z';
const PHONE = 'M17 1.01L7 1c-1.1 0-2 .9-2 2v18c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V3c0-1.1-.9-1.99-2-1.99zM17 19H7V5h10v14z';
const PLUS = 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z';
const DOTS = 'M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z';
const SHARE = 'M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z';
// Sparkles for Ask JotDrop, the same sign as in the web app and Obsidian.
const SPARKLES = 'M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z';
// File chips, by kind (cloud/shared/filekinds.json); the file name next to the icon says the same in words.
const FILE_ICONS = {
  pdf: 'M20 2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-8.5 7.5c0 .83-.67 1.5-1.5 1.5H9v2H7.5V7H10c.83 0 1.5.67 1.5 1.5v1zm5 2c0 .83-.67 1.5-1.5 1.5h-2.5V7H15c.83 0 1.5.67 1.5 1.5v3zm4-3H19v1h1.5V11H19v2h-1.5V7h3v1.5zM9 9.5h1v-1H9v1zM4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm10 5.5h1v-3h-1v3z',
  video: 'M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4h-4z',
  file: 'M6 2c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6H6zm7 7V3.5L18.5 9H13z',
};
// Two sheets for Find duplicates, the same sign as in Obsidian.
const COPY = 'M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z';
// The files Ask JotDrop can send, in its "What goes along" list; the kind is also there in words.
const ASK_FILE_ICONS = {
  image: 'M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z',
  pdf: FILE_ICONS.pdf,
  audio: 'M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z',
};
const LINK = 'M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z';

// The formatting buttons of a new note.
const FORMAT_ICONS = {
  bullet: 'M4 10.5c-.83 0-1.5.67-1.5 1.5s.67 1.5 1.5 1.5 1.5-.67 1.5-1.5-.67-1.5-1.5-1.5zm0-6c-.83 0-1.5.67-1.5 1.5S3.17 7.5 4 7.5 5.5 6.83 5.5 6 4.83 4.5 4 4.5zm0 12c-.83 0-1.5.68-1.5 1.5s.68 1.5 1.5 1.5 1.5-.68 1.5-1.5-.67-1.5-1.5-1.5zM7 19h14v-2H7v2zm0-6h14v-2H7v2zm0-8v2h14V5H7z',
  ordered: 'M2 17h2v.5H3v1h1v.5H2v1h3v-4H2v1zm1-9h1V4H2v1h1v3zm-1 3h1.8L2 13.1v.9h3v-1H3.2L5 10.9V10H2v1zm5-6v2h14V5H7zm0 14h14v-2H7v2zm0-6h14v-2H7v2z',
  indent: 'M3 21h18v-2H3v2zM3 8v8l4-4-4-4zm8 9h10v-2H11v2zM3 3v2h18V3H3zm8 6h10V7H11v2zm0 4h10v-2H11v2z',
  outdent: 'M11 17h10v-2H11v2zm-8-5l4 4V8l-4 4zm0 9h18v-2H3v2zM3 3v2h18V3H3zm8 6h10V7H11v2zm0 4h10v-2H11v2z',
};
const CLIP = 'M16.5 6v11.5c0 2.21-1.79 4-4 4s-4-1.79-4-4V5c0-1.38 1.12-2.5 2.5-2.5s2.5 1.12 2.5 2.5v10.5c0 .55-.45 1-1 1s-1-.45-1-1V6H10v9.5c0 1.38 1.12 2.5 2.5 2.5s2.5-1.12 2.5-2.5V5c0-2.21-1.79-4-4-4S7 2.79 7 5v12.5c0 3.04 2.46 5.5 5.5 5.5s5.5-2.46 5.5-5.5V6h-1.5z';
const TAG = 'M17.63 5.84C17.27 5.33 16.67 5 16 5L5 5.01C3.9 5.01 3 5.9 3 7v10c0 1.1.9 1.99 2 1.99L16 19c.67 0 1.27-.33 1.63-.84L22 12l-4.37-6.16z';

async function post(message) {
  const result = await webviewApi.postMessage(message);
  if (result && typeof result === 'object' && result.error) throw new Error(result.error);
  return result;
}

// Ask JotDrop runs in the plugin's main process; this page shows its window (ask.js).
const askJotDrop = createAsk({ h, post, toast, openCard, fileIcon: (kind) => icon(ASK_FILE_ICONS[kind] || FILE_ICONS.file) });
// Find duplicates compares on this device; "Merge with AI" hands the pair to the Ask window.
const duplicates = createDuplicates({ h, post, openAsk: (options) => askJotDrop.open(options), where: (id) => notebookPath(id) });

// "Work › Projects": the notebook a note is in, with its parents. A note the board does not hold (the trash) has no path.
function notebookPath(noteId) {
  const card = state.cards.find((c) => c.id === noteId);
  const names = [];
  for (let id = card && card.folderId, guard = 0; id && guard < 20; guard += 1) {
    const folder = state.folders.find((f) => f.id === id);
    if (!folder) break;
    names.unshift(folder.title);
    id = folder.parent_id;
  }
  return names.join(' › ');
}

// A toast with an Undo button stays longer: a thumb needs time to find it (forum 51337, 19 Nov).
function toast(text, undo) {
  if (!els) return;
  els.toast.textContent = text;
  if (undo) els.toast.append(' ', h('button', { type: 'button', class: 'jd-toast-undo', onclick: () => { els.toast.classList.remove('is-shown'); undo(); } }, t.undo));
  els.toast.classList.add('is-shown');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => els.toast.classList.remove('is-shown'), undo ? 7000 : 3500);
}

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

// ---- data ----

function scheduleReload(wait = 250) {
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(load, wait);
}

async function load() {
  // A reload from the previous drop must not replace a card during the next long press, nor an audio player whose own menu
  // is open (joplin #52): the board would lose track of it and swallow a later tap.
  if (pendingDrag || drag || openMenu || openPlayer) return scheduleReload(1000);
  let data;
  try {
    data = await post({ type: 'load', draft: !els });
  } catch {
    toast(t.failed);
    return;
  }
  // The press may have started while Joplin was preparing the response.
  if (pendingDrag || drag || openMenu || openPlayer) return scheduleReload(1000);
  openingCard = false;
  const freshOpen = !!els && data.freshOpenRevision !== appliedOpenRevision && !data.view;
  if (!els) {
    if (data.scroll && data.scroll.y > 0) {
      restore = data.scroll;
      // The board stays hidden until it is back at its old place, so it does not show the top first and then jump.
      document.documentElement.classList.add('jd-restoring');
      setTimeout(revealBoard, 2000);
    }
    t = STRINGS[String(data.locale).slice(0, 2)] || STRINGS.en;
    locale = String(data.locale).replace('_', '-');
    document.documentElement.dataset.platform = data.platform;
    // Coming back from a note: the search, notebook, tag and archive filters are as they were (forum 51337, 20 Nov).
    // A notebook that is gone is dropped; the drawer, tag and search follow the notes that are there.
    if (data.view) {
      Object.assign(state, { query: data.view.query, tag: data.view.tag, paper: data.view.paper, archive: data.view.archive });
      if ((data.folders || []).some((f) => f.id === data.view.folderId)) state.folderId = data.view.folderId;
      // A search shows the same cards as before the note: some matched text this new board has not read yet (forum 51337 #46).
      if (state.query.trim() && Array.isArray(data.view.found)) state.found = new Set(data.view.found);
    } else {
      state.folderId = data.initialNotebookId || '';
      state.tag = data.initialTag || '';
    }
    buildShell();
    els.search.value = state.query;
    syncSearchClear();
  } else if (freshOpen) {
    Object.assign(state, { query: '', folderId: data.initialNotebookId || '', tag: data.initialTag || '', paper: '', archive: false, found: null });
    els.search.value = '';
    syncSearchClear();
  }
  appliedOpenRevision = data.freshOpenRevision;
  applyTheme();
  state.cloud = data.cloud;
  renderCloudButton(data.cloud);
  // Straight cards (#48) is only a look, so the cards are not rebuilt for it.
  document.documentElement.dataset.cards = data.straightCards ? 'straight' : '';
  // Nothing changed for the board (our own write coming back, a note it does not show): cards stay put.
  const same = JSON.stringify([data.cards, data.folders, data.drawers, data.paperTipClosed, data.phoneCard, data.showCardDetails, data.showCardImages, data.boardFolder]);
  if (same === lastData && !freshOpen) return;
  lastData = same;
  Object.assign(state, { cards: data.cards, folders: data.folders, drawers: data.drawers || [], paperTipClosed: !!data.paperTipClosed, phoneCard: !!data.phoneCard, showCardDetails: data.showCardDetails !== false, showCardImages: data.showCardImages !== false, boardFolder: data.boardFolder });
  if (state.query.trim()) runSearch(true);
  renderAll(freshOpen);
  if (data.draft) restoreDraft(data.draft);
}

async function ensurePreviews(cards) {
  const missing = cards.filter((c) => (previews.get(c.id) || {}).updated !== c.updated).map((c) => c.id);
  for (let i = 0; i < missing.length; i += PAGE) {
    for (const shownCard of await post({ type: 'previews', ids: missing.slice(i, i + PAGE) })) previews.set(shownCard.id, shownCard);
  }
}

async function update(message, done, undo) {
  if (message.id === DRAFT) return changeDraft(message);
  try {
    replaceCard(await post(message));
    if (done) toast(done, undo);
  } catch (error) {
    if (message.type === 'saveDrawing') throw error;
    toast(String(error && error.message).includes('changed') ? t.changed : t.failed);
    await load();
  }
}

// Archive, unarchive, pin and unpin are one tap and easy to hit by accident: the toast offers Undo, which sets the old value back.
function undoable(c, type, key, done) {
  const was = c[key];
  update({ type, id: c.id, [key]: !was }, done, () => update({ type, id: c.id, [key]: was }, t.undone));
}

function replaceCard(card) {
  previews.set(card.id, card.preview);
  const i = state.cards.findIndex((c) => c.id === card.id);
  if (i < 0) return;
  const moved = state.cards[i].pinned !== card.pinned || state.cards[i].archived !== card.archived;
  state.cards[i] = card;
  if (moved) return renderAll(false);
  // A tick or a colour keeps the card in its place (Eric, 26 Oct: cards stay put).
  const old = els.grid.querySelector(`[data-id="${card.id}"]`);
  if (old) {
    const scroller = boardScroller();
    const hold = taskScrollHold?.id === card.id ? taskScrollHold : null;
    const y = hold ? hold.y : scroller.scrollTop;
    cardPreviews.get(card.id)?.destroy();
    const replacement = cardEl(card);
    old.replaceWith(replacement);
    refreshDraggedCard();
    cardPreviews.get(card.id)?.fit();
    restoreBoardScroll(scroller, y, hold);
  }
}

// ---- filters ----

function descendants(id) {
  const ids = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const f of state.folders) if (ids.has(f.parent_id) && !ids.has(f.id)) { ids.add(f.id); grew = true; }
  }
  return ids;
}

function inFolder() {
  const here = state.cards.filter((c) => c.archived === state.archive);
  if (!state.folderId) return here;
  const ids = descendants(state.folderId);
  return here.filter((c) => ids.has(c.folderId));
}

function visibleCards() {
  const q = state.query.trim().toLowerCase();
  return inFolder().filter((c) => (!state.tag || c.tags.includes(state.tag))
    && (!state.paper || inDrawer(c.tags, state.paper))
    && (!q || (state.found && state.found.has(c.id))
      // Joplin's own search language is answered by Joplin alone: the words of "title:tax" are no text to match here.
      || (!isAdvancedSearch(q) && `${c.title}\n${(previews.get(c.id) || {}).body || ''}\n${c.tags.join(' ')}`.toLowerCase().includes(q))));
}

// Title, tags and fetched text match at once; Joplin's index adds the notes the board has not fetched.
// `keepPlace` is the same search again (the board came back or reloaded): its cards stay and the board does not move.
function runSearch(keepPlace = false) {
  viewDirty = true;
  const token = ++searchToken;
  clearTimeout(searchTimer);
  const text = state.query;
  if (!text.trim()) {
    state.found = null;
    return renderGrid(!keepPlace);
  }
  renderGrid(!keepPlace);
  searchTimer = setTimeout(async () => {
    let ids = [];
    try { ids = await post({ type: 'search', text }); } catch { /* the local match above still stands */ }
    if (token !== searchToken) return;
    const before = state.found;
    state.found = new Set(keepPlace && before ? [...before, ...ids] : ids);
    // Joplin adds no card: build nothing again (a second build moves the place when photos load late on a phone).
    if (keepPlace && before && state.found.size === before.size) return;
    renderGrid(!keepPlace);
  }, 200);
}

function syncSearchClear() {
  if (els) els.searchClear.classList.toggle('is-shown', els.search.value !== '');
}

function renderSearchHint() {
  if (els) els.search.placeholder = narrow && narrow.matches && noteCount ? t.searchIn(noteCount) : t.search;
}

function folderName(id) {
  return (state.folders.find((f) => f.id === id) || {}).title || '';
}

// ---- shell ----

function buildShell() {
  const search = h('input', { type: 'search', class: 'jd-search', placeholder: t.search, 'aria-label': t.search,
    oninput: (e) => { state.query = e.target.value; if (!isAdvancedSearch(state.query)) state.found = null; syncSearchClear(); runSearch(); } });
  // The browser's own clear cross only shows while the box has focus (forum 51337, 20 Nov), so the box has its own: it stays
  // while there is text, and it is a shape and a label, not only a colour.
  const searchClear = h('button', { type: 'button', class: 'jd-search-clear', title: t.clearSearch, 'aria-label': t.clearSearch,
    onclick: () => { search.value = ''; state.query = ''; state.found = null; syncSearchClear(); runSearch(); } }, '×');
  const searchBox = h('div', { class: 'jd-searchbox' }, search, searchClear);
  const folder = h('select', { class: 'jd-folder', 'aria-label': t.allNotebooks,
    onchange: (e) => { state.folderId = e.target.value; state.tag = ''; renderAll(true); } });
  const archive = h('button', { type: 'button', class: 'jd-chip jd-archive', 'aria-pressed': 'false', onclick: toggleArchive });
  const cloud = h('button', { type: 'button', class: 'jd-chip jd-cloud', title: t.cloudTitle,
    onclick: async () => {
      try {
        const { message } = await post({ type: 'cloud' });
        if (message) toast(message);
      } catch { toast(t.failed); }
      scheduleReload(0);
    } });
  // Drawing is for everyone (Eric, 2 Nov): a new drawing becomes a note with the picture in it, like on Android.
  // `jd-tool`, not `jd-draw`: that class is the whole drawing window's look (wide, padded, amber shadow).
  const draw = canDraw() ? h('button', { type: 'button', class: 'jd-chip jd-tool', title: t.newDrawing, 'aria-label': t.newDrawing, onclick: startDrawing }, icon(PENCIL), ` ${t.drawing}`) : null;
  const askChip = h('button', { type: 'button', class: 'jd-chip jd-tool jd-ask-chip', title: t.askTitle, onclick: (e) => { e.stopPropagation(); askJotDrop.open(); } }, icon(SPARKLES), ` ${t.ask}`);
  const dupChip = h('button', { type: 'button', class: 'jd-chip jd-tool jd-dup-chip', title: t.dupTitle, onclick: (e) => { e.stopPropagation(); duplicates.open(); } }, icon(COPY), ` ${t.dup}`);
  // Last in the row. Hidden by board.css on a wide screen, where the chips above are all in view.
  const tools = h('button', { type: 'button', class: 'jd-chip jd-tools-btn', title: t.tools, 'aria-label': t.tools, 'aria-haspopup': 'menu',
    onclick: (e) => { e.stopPropagation(); showTools(e.currentTarget); } }, icon(DOTS));
  const count = h('p', { class: 'jd-count' });
  const tags = h('div', { class: 'jd-tags' });
  const grid = h('div', { class: 'jd-grid' });
  const more = h('div', { class: 'jd-more', 'aria-hidden': 'true' });
  const toastEl = h('div', { class: 'jd-toast', role: 'status', 'aria-live': 'polite' });
  // The board comes back where it was, so a long board needs a quick way up to the search and filters (forum, 5 Nov).
  const scroller = boardScroller();
  const toTop = h('button', { type: 'button', class: 'jd-totop', title: t.toTop, 'aria-label': t.toTop,
    onclick: () => scroller.scrollTo({ top: 0 }) }, '↑');
  const showToTop = () => toTop.classList.toggle('is-shown', scroller.scrollTop > scroller.clientHeight);
  (desktopBoard() ? scroller : window).addEventListener('scroll', () => {
    if (taskScrollHold && scroller.scrollTop !== taskScrollHold.y) scroller.scrollTop = taskScrollHold.y;
    showToTop(); releaseTaskHeightIfOffscreen(); scheduleRemember();
  }, { passive: true });
  for (const type of ['pointerdown', 'touchstart', 'wheel', 'keydown']) window.addEventListener(type, releaseTaskScroll, { capture: true, passive: true });
  window.addEventListener('click', (e) => { if (!e.target.closest?.('.jd-task .jd-check')) releaseTaskScroll(); }, true);
  window.addEventListener('blur', flushRemember);
  window.addEventListener('pagehide', flushRemember);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushRemember(); });
  els = { search, searchClear, folder, archive, cloud, count, tags, grid, more, toast: toastEl };
  narrow = window.matchMedia('(max-width: 599px)');
  narrow.addEventListener('change', renderSearchHint);
  compact = window.matchMedia(COMPACT_QUERY);
  // The Paper drawer chip leaves the tag row or comes back with the screen shape.
  compact.addEventListener('change', () => { if (els && els.tags) renderTags(); });
  const top = h('header', { class: 'jd-top' },
    h('div', { class: 'jd-brand' }, h('span', { class: 'jd-word', text: 'JotDrop' }), count),
    h('div', { class: 'jd-filters' }, searchBox, folder, archive, draw, askChip, dupChip, cloud, tools));
  document.getElementById('jotdrop-root').replaceChildren(top, tags, buildComposer(), grid, more, toTop, toastEl);
  // Filters that no longer fit beside the title wrap under it (board.css); there they start at the left (#62).
  const [brand, filters] = top.children;
  new ResizeObserver(() => top.classList.toggle('is-stacked', brand.offsetHeight > 0 && filters.offsetTop > brand.offsetTop)).observe(top);
  new ResizeObserver(() => { if (columnCount() !== columnsShown) renderGrid(); }).observe(grid);
  // A turned phone or a resized window changes how many tags fit on the one line.
  let tagsWidth = 0;
  new ResizeObserver(() => { const width = tags.clientWidth; if (width !== tagsWidth) { tagsWidth = width; if (refitTags) refitTags(); } }).observe(tags);
  new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) loadMore(); }, { root: desktopBoard() ? scroller : null, rootMargin: '800px' }).observe(more);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  // A field in a menu brings up a phone's keyboard, and what is left of the screen may not reach down to the menu.
  window.addEventListener('resize', () => { if (openMenu && menuAnchor.isConnected) placeMenu(openMenu, menuAnchor); });
  // The reader's own scrolling ends the hold on the card that was opened.
  for (const type of ['touchstart', 'wheel', 'mousedown', 'keydown']) window.addEventListener(type, releaseCard, { capture: true, passive: true });
  // A tap outside an open menu only closes it: the card or button under the finger must not act as well (forum 51337, 18 Nov).
  // It runs in the capture phase, before every other handler, so the "More" button closes its own menu instead of opening it
  // again, and the same goes for all the menus.
  document.addEventListener('click', (e) => {
    if (!openMenu || openMenu.contains(e.target)) return;
    e.stopPropagation();
    e.preventDefault();
    closeMenu();
  }, true);
  // The same for the audio player's own menu and slider (joplin #52): a tap on a card would open it and stop the sound.
  document.addEventListener('pointerdown', (e) => {
    closingPlayer = !!openPlayer && !openPlayer.contains(e.target);
    if (!closingPlayer) return;
    openPlayer.blur();
    openPlayer = null;
  }, true);
  document.addEventListener('click', (e) => {
    if (!closingPlayer) return;
    closingPlayer = false;
    openPlayer = null;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  setupDrag();
}

// The same actions sit behind the chips (wide screen) and the "More" menu (a phone), so each is written once.
function toggleArchive() {
  state.archive = !state.archive;
  state.tag = '';
  renderAll(true);
}

// Drawing is for everyone (Eric, 2 Nov): a new drawing becomes a note with the picture in it, like on Android.
// Not on a phone (forum 51337, 20 Nov): Joplin on Android gives a plugin no way to make a picture file (the resource API wants
// a file path), so a drawing could not be saved there, and Joplin has its own "Draw picture" on the phone. Before, the drawing
// window opened, "Saving..." stayed on the screen for good and nothing was saved.
const canDraw = () => document.documentElement.dataset.platform !== 'mobile';

function startDrawing() {
  openDrawing(null, async (png) => {
    const card = await post({ type: 'saveDrawing', png, name: drawingFileName(), title: t.drawing, folderId: state.folderId });
    previews.set(card.id, card.preview);
    state.cards.unshift(card);
    renderAll(true);
    toast(t.drawingSaved);
  });
}

function togglePaper() {
  state.paper = state.paper ? '' : BASE;
  renderAll(true);
}

// The "More" menu on a phone. A view that is on carries a ✓ here, and stays a chip on the board as well (the Archive chip,
// the Paper drawer chips), so nothing is hidden and the state is never only a colour.
function showTools(anchor) {
  closeMenu();
  const archived = state.cards.filter((c) => c.archived).length;
  const papers = inFolder().filter((c) => inDrawer(c.tags, BASE)).length;
  const item = (label, path, on, go) => h('button', { type: 'button', role: on === null ? 'menuitem' : 'menuitemcheckbox', 'aria-checked': on === null ? null : String(on),
    onclick: (e) => { e.stopPropagation(); closeMenu(); go(); } },
  icon(path), label, on ? h('span', { class: 'menu-check', text: '✓' }) : null);
  const menu = h('div', { class: 'card-menu menu-tools', role: 'menu', 'aria-label': t.tools },
    item(`${t.archiveView}${archived ? ` (${archived})` : ''}`, BOX, state.archive, toggleArchive),
    canDraw() ? item(t.drawing, PENCIL, null, startDrawing) : null,
    item(t.ask, SPARKLES, null, () => askJotDrop.open()),
    item(t.dup, COPY, null, () => duplicates.open()),
    item(`${t.paperDrawer}${papers ? ` (${papers})` : ''}`, TRAY, Boolean(state.paper), togglePaper));
  showMenu(menu, anchor);
}

// ---- drawing ----

// A yes/no box inside the drawing overlay: the webview has no window.confirm of its own.
function ask(overlay, text, yesLabel) {
  return new Promise((resolve) => {
    const done = (answer) => { box.remove(); resolve(answer); };
    const box = h('div', { class: 'jd-draw-ask', role: 'alertdialog', 'aria-modal': 'true' },
      h('p', { text }),
      h('div', { class: 'jd-draw-ask-actions' },
        h('button', { type: 'button', onclick: () => done(false) }, t.drawLabels.cancel || 'Cancel'),
        h('button', { type: 'button', class: 'jd-draw-ask-yes', onclick: () => done(true) }, yesLabel)));
    overlay.append(box);
    box.querySelector('.jd-draw-ask-yes').focus();
  });
}

// The drawing screen shared with the web app and the Obsidian plugin, over the board. `onSave` gets the PNG as base64.
function openDrawing(initial, onSave) {
  const labels = { ...t.drawLabels };
  const overlay = h('div', { class: 'jd-draw-overlay', role: 'dialog', 'aria-modal': 'true' });
  const editor = createDrawingEditor({
    initial,
    labels,
    confirm: (text) => ask(overlay, text, text === (labels.clearAsk || 'Clear the whole drawing?') ? (labels.clear || 'Clear') : (labels.discard || 'Discard')),
    onCancel: () => overlay.remove(),
    onSave: async ({ png }) => {
      let text = '';
      for (let i = 0; i < png.length; i += 0x8000) text += String.fromCharCode(...png.subarray(i, i + 0x8000));
      try {
        await onSave(btoa(text));
      } catch (error) {
        throw new Error(String(error && error.message) === 'desktop' ? t.drawingDesktop : t.failed);
      }
      overlay.remove();
    },
  });
  overlay.append(editor.element);
  overlay.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); editor.close(); } });
  document.body.append(overlay);
  editor.canvas.focus();
}

// Edit drawing: the lines of the card's picture open again; saving makes a new picture that takes its place in the note.
async function editDrawing(c, image) {
  let drawing = null;
  try {
    const data = atob(await post({ type: 'drawingData', id: image.id }));
    drawing = readDrawing(Uint8Array.from(data, (ch) => ch.charCodeAt(0)));
  } catch { /* not readable: told below */ }
  if (!drawing) return toast(t.failed);
  openDrawing(drawing, async (png) => {
    await update({ type: 'saveDrawing', png, name: drawingFileName(), noteId: c.id, replaces: image.id }, t.drawingSaved);
  });
}

function drawButton(c, image) {
  return h('button', { type: 'button', class: 'jd-act jd-draw-edit', title: t.editDrawing, 'aria-label': t.editDrawing,
    onclick: (e) => { e.stopPropagation(); editDrawing(c, image); } }, icon(PENCIL));
}

// The note in "Take a note" has everything a note has that is already there (Eric, 24 Dec): the menus of a card work on
// this one too. Nothing is in Joplin before Close; `changes` are the messages a card would send, in the order they were chosen.
const DRAFT = 'new';
let draft = null;
let changeDraft = () => {};
let restoreDraft = () => {};

function showLink(anchor, body) {
  closeMenu();
  const input = h('input', { type: 'text', inputmode: 'url', class: 'menu-time', placeholder: 'https://', 'aria-label': t.linkAddress });
  const insert = () => { closeMenu(); if (!replaceIn(body, linkEdit(body.value, body.selectionStart, body.selectionEnd, input.value))) body.focus(); };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); insert(); } });
  showMenu(h('div', { class: 'card-menu', role: 'dialog', 'aria-label': t.link },
    h('label', { class: 'menu-pick' }, t.linkAddress, input),
    h('button', { type: 'button', class: 'menu-set', onclick: insert }, t.link)), anchor);
  input.focus();
}

function showTags(anchor) {
  closeMenu();
  const input = h('input', { type: 'text', class: 'menu-time', 'aria-label': t.tagsHint, value: draft.names.join(', ') });
  const set = () => {
    closeMenu();
    // Joplin keeps tags in lower case.
    changeDraft({ type: 'setTags', tags: [...new Set(input.value.split(',').map((name) => name.trim().toLowerCase()).filter(Boolean))] });
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); set(); } });
  showMenu(h('div', { class: 'card-menu', role: 'dialog', 'aria-label': t.tags },
    h('label', { class: 'menu-pick' }, t.tagsHint, input),
    h('button', { type: 'button', class: 'menu-set', onclick: set }, t.set)), anchor);
  input.focus();
}

function buildComposer() {
  const title = h('input', { class: 'jd-c-title', placeholder: t.title, 'aria-label': t.title });
  const body = h('textarea', { class: 'jd-c-body', placeholder: t.takeNote, 'aria-label': t.takeNote, rows: 1 });
  const where = h('span', { class: 'jd-c-where' });
  // Not a submit button: Joplin's web app shows the panel in a sandboxed iframe without allow-forms, where a form submission
  // is blocked and the submit handler never runs, so Close did nothing there (forum 51337 #52, 24 Nov).
  const save = h('button', { type: 'button', class: 'jd-c-save', text: t.close, onclick: () => submit() });

  // Buttons with a sign carry their name for a screen reader and as a tooltip; the ones for the note itself are in words.
  const format = (command, sign) => h('button', { type: 'button', class: 'jd-c-format', title: t.formats[command], 'aria-label': t.formats[command], 'aria-pressed': 'false', 'data-format': command,
    onclick: () => { formatIn(body, command); showFormats(); } }, sign);
  const sign = (tag, letter) => h(tag, { 'aria-hidden': 'true', text: letter });
  const formatBar = h('div', { class: 'jd-c-formats', role: 'toolbar', 'aria-label': t.formatting },
    format('checklist', [checkboxIcon(true), ` ${t.formats.checklist}`]), ...['bullet', 'ordered', 'indent', 'outdent'].map((command) => format(command, icon(FORMAT_ICONS[command]))),
    format('bold', sign('b', 'B')), format('italic', sign('i', 'I')), format('heading', sign('b', 'H')),
    h('button', { type: 'button', class: 'jd-c-format', title: t.link, 'aria-label': t.link, 'aria-haspopup': 'dialog', onclick: (e) => { e.stopPropagation(); showLink(e.currentTarget, body); } }, icon(LINK)),
    h('button', { type: 'button', class: 'jd-c-format', title: t.moreFormats, 'aria-label': t.moreFormats, 'aria-haspopup': 'menu', onclick: (e) => {
      e.stopPropagation();
      closeMenu();
      showMenu(h('div', { class: 'card-menu', role: 'menu', 'aria-label': t.moreFormats }, ['highlight', 'strike', 'quote', 'code', 'rule', 'table'].map((command) =>
        h('button', { type: 'button', role: 'menuitem', onclick: () => { closeMenu(); formatIn(body, command); showFormats(); } }, t.formats[command]))), e.currentTarget);
    } }, icon(DOTS)));
  const showFormats = () => {
    const on = formatsIn(body);
    for (const button of formatBar.querySelectorAll('[data-format]')) button.setAttribute('aria-pressed', String(on.includes(button.dataset.format)));
  };
  for (const type of ['keyup', 'mouseup', 'input', 'focus']) body.addEventListener(type, showFormats);
  // Pressing a button leaves the caret and the selection where they are.
  formatBar.addEventListener('mousedown', (e) => e.preventDefault());
  listKeys(body);

  const option = (path, onclick, popup) => h('button', { type: 'button', class: 'jd-chip jd-c-option', 'aria-haspopup': popup, onclick: (e) => { e.stopPropagation(); onclick(e.currentTarget); } }, icon(path), h('span'));
  // Only Joplin on a computer lets a plugin make a file (see canDraw).
  const attach = canDraw() ? option(CLIP, pickFiles) : null;
  const drawing = canDraw() ? option(PENCIL, () => openDrawing(null, async (png) => { files.push({ name: drawingFileName(), png }); showDraft(); })) : null;
  const color = option(PALETTE, (el) => showColors(el, draft), 'menu');
  const pin = option(PIN, () => changeDraft({ type: 'setPinned', pinned: !draft.pinned }));
  const remind = option(BELL, (el) => showReminders(el, draft), 'menu');
  const paper = option(TRAY, (el) => showPaper(el, draft), 'dialog');
  const tags = option(TAG, showTags, 'dialog');
  const chosen = h('div', { class: 'jd-files' });
  const form = h('form', { class: 'jd-compose' }, title, body, chosen, formatBar,
    h('div', { class: 'jd-c-options', role: 'group', 'aria-label': t.options }, attach, drawing, color, pin, remind, paper, tags), h('div', { class: 'jd-c-bar' }, where, save));

  let files = [], changes = [];
  // Joplin throws the board away without a word when another note opens, so what is in the box goes to the plugin at every
  // change and comes back with the next board. The files only when something was chosen: a drawing is large to send at every key.
  let keeping = false, kept = false;
  function keep(chosen) {
    if (!keeping) return;
    const some = Boolean(title.value || body.value || files.length || changes.length);
    if (some || kept) post({ type: 'draft', draft: some ? { title: title.value, body: body.value, open: form.classList.contains('is-open'), height: body.style.height || dragged, ...(chosen ? { note: draft, changes, files } : {}) } : null }).catch(() => {});
    kept = some;
  }
  async function pickFiles() {
    try { files.push(...await post({ type: 'pickFiles' })); } catch { toast(t.failed); }
    showDraft();
  }
  // What was chosen is in words on its button.
  function showDraft() {
    const say = (button, text, on) => { if (button) { button.lastChild.textContent = on ? `✓ ${text}` : text; button.classList.toggle('is-chosen', Boolean(on)); } };
    say(attach, t.attach);
    say(drawing, t.drawing);
    say(color, draft.color === 'default' ? t.color : t.colorIs(t.colors[COLOR_KEYS.indexOf(draft.color)]), draft.color !== 'default');
    say(pin, draft.pinned ? t.pinned : t.pin, draft.pinned);
    pin.setAttribute('aria-pressed', String(draft.pinned));
    say(remind, draft.due ? new Date(draft.due).toLocaleString(locale, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', ...(new Date(draft.due).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) }) : t.remind, draft.due);
    say(paper, draft.tags.length ? [drawerShown(draft.tags[0]), draft.expires ? t.expires(dayShown(draft.expires)) : ''].filter(Boolean).join(' · ') : t.paperDrawer, draft.tags.length);
    say(tags, draft.names.length ? t.tagsAre(draft.names.join(', ')) : t.tags, draft.names.length);
    for (const key of COLOR_KEYS) form.classList.toggle(`note-${key}`, key === draft.color);
    chosen.hidden = !files.length;
    chosen.replaceChildren(...files.map((file) => h('span', { class: 'file-chip' }, icon(FILE_ICONS[fileKind(file.name)] || FILE_ICONS.file),
      h('span', { class: 'file-chip-name', text: file.name }), file.size ? h('span', { class: 'file-chip-size', text: `· ${sizeText(file.size)}` }) : null,
      h('button', { type: 'button', class: 'jd-c-remove', title: t.removeFile(file.name), 'aria-label': t.removeFile(file.name), onclick: () => { files = files.filter((one) => one !== file); showDraft(); } }, '×'))));
    keep(true);
  }
  changeDraft = (message) => {
    if (message.type === 'setColor') draft.color = message.color;
    if (message.type === 'setPinned') draft.pinned = message.pinned;
    if (message.type === 'setReminder') draft.due = message.due;
    if (message.type === 'setTags') draft.names = message.tags;
    if (message.type === 'setPaper') {
      draft.tags = message.drawer ? [message.drawer] : [];
      draft.expires = message.drawer ? message.expires : '';
      // A warning is the note's reminder, as on a card: it shows on "Remind me", and stays when only the drawer changes.
      if (draft.expires && message.warn) {
        changeDraft({ type: 'setReminder', due: new Date(warnReminder(draft.expires, message.warn)).getTime() });
        message = { ...message, warn: '' };
      }
    }
    changes = [...changes.filter((one) => one.type !== message.type), message];
    showDraft();
  };
  const empty = () => {
    title.value = '';
    body.value = '';
    draft = { id: DRAFT, color: 'default', pinned: false, due: 0, tags: [], expires: '', names: [] };
    files = [];
    changes = [];
    showDraft();
    showFormats();
  };
  // A size the user dragged with the handle belongs to the open box: a closed box is one line again (forum 51337, 19 Nov), and the size comes back when the box opens.
  let dragged = '';
  const open = () => {
    if (!form.classList.contains('is-open') && dragged) body.style.height = dragged;
    form.classList.add('is-open');
    body.rows = 3;
    where.textContent = `${t.savesTo}: ${folderName(state.folderId || state.boardFolder)}`;
  };
  const close = () => { dragged = body.style.height || dragged; body.style.height = ''; form.classList.remove('is-open'); body.rows = 1; if (form.contains(document.activeElement)) document.activeElement.blur(); keep(); };
  const submit = async () => {
    if (save.disabled) return;
    if (!title.value.trim() && !body.value.trim() && !files.length) { empty(); return close(); }
    save.disabled = true;
    try {
      const { partly, ...card } = await post({ type: 'create', title: title.value, body: body.value, folderId: state.folderId, files, changes, drawing: t.drawing });
      previews.set(card.id, card.preview);
      state.cards.unshift(card);
      empty();
      close();
      renderAll(true);
      toast(partly ? t.partlySaved : t.saved);
    } catch {
      toast(t.failed);
    } finally {
      save.disabled = false;
    }
  };
  form.addEventListener('focusin', () => { open(); keep(); });
  form.addEventListener('input', () => keep());
  form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
  form.addEventListener('keydown', (e) => {
    // Enter in the title saves here, not through the form, which Joplin's web app blocks in its sandboxed frame (forum 51337 #52, 24 Nov).
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || (e.target === title && !e.isComposing))) { e.preventDefault(); submit(); }
    if (e.key === 'Escape' && !openMenu) close(); // With a menu open only the menu closes.
  });
  empty();
  keeping = true;
  // The box as it was, without taking the focus: on a phone that would open the keyboard.
  restoreDraft = (was) => {
    title.value = was.title;
    body.value = was.body;
    dragged = was.height;
    if (was.note) ({ note: draft, changes, files } = was);
    if (was.open) open();
    showDraft();
    showFormats();
  };
  return form;
}

// ---- render ----

function renderAll(fromTop) {
  viewDirty = true;
  renderFolders();
  renderTags();
  renderArchiveButton();
  renderGrid(fromTop);
}

function renderCloudButton(cloud) {
  if (!cloud) return;
  els.cloud.textContent = !cloud.connected ? t.cloudOff : cloud.total ? `Cloud ${cloud.done}/${cloud.total}` : cloud.problem ? t.cloudProblem : t.cloudOn;
}

function renderArchiveButton() {
  const n = state.cards.filter((c) => c.archived).length;
  els.archive.setAttribute('aria-pressed', String(state.archive));
  els.archive.textContent = `${state.archive ? '✓ ' : ''}${t.archiveView}${n ? ` (${n})` : ''}`;
}

function renderFolders() {
  const options = [h('option', { value: '', text: t.allNotebooks })];
  const walk = (parent, depth) => {
    for (const f of state.folders.filter((x) => (x.parent_id || '') === parent).sort((a, b) => a.title.localeCompare(b.title))) {
      options.push(h('option', { value: f.id, text: `${'  '.repeat(depth)}${f.title}` }));
      walk(f.id, depth + 1);
    }
  };
  walk('', 0);
  els.folder.replaceChildren(...options);
  els.folder.value = state.folderId;
}

function renderTags() {
  const counts = new Map();
  // Drawers have their own chips below, so they are not #tags as well.
  for (const c of inFolder()) for (const tag of c.tags) if (!isPaperDrawer(tag)) counts.set(tag, (counts.get(tag) || 0) + 1);
  const names = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 12).map(([name]) => name);
  // The chosen tag leads, so the filter that is on never waits behind the "+N" of the one-line row.
  if (state.tag) {
    const at = names.indexOf(state.tag);
    if (at >= 0) names.splice(at, 1);
    names.unshift(state.tag);
  }
  // The chosen chip carries a ✓ as well as its colour (colour-blind safe).
  const chip = (label, value) => {
    const on = state.tag === value;
    return h('button', { type: 'button', class: 'jd-chip', 'aria-pressed': String(on), title: value ? label : undefined, onclick: () => { state.tag = value; renderAll(true); } }, on ? '✓ ' : '', label);
  };
  const chips = [...paperChips(), ...(names.length ? [chip(t.allTags, ''), ...names.map((n) => chip(`#${n}`, n))] : [])];
  if (!chips.length) { refitTags = null; return els.tags.replaceChildren(); }
  const list = h('div', { class: 'jd-tags-list' }, chips);
  const toggle = h('button', { type: 'button', class: 'jd-chip jd-tags-toggle', 'aria-expanded': 'false', onclick: () => { tagsOpen = !tagsOpen; renderTags(); } });
  els.tags.replaceChildren(list, toggle);
  refitTags = () => fitTags(list, toggle);
  refitTags();
}

// The tag row is one line (forum 51337, 20 Nov: many tags filled the top of a phone). What does not fit on that line waits
// behind a "+N" button, which opens the whole row and closes it again. Whole chips only: a cut chip would be unreadable.
let tagsOpen = false;
let refitTags = null;
function fitTags(list, toggle) {
  const chips = [...list.children];
  list.classList.add('is-open');
  list.style.removeProperty('--jd-row');
  chips.forEach((chip) => chip.classList.remove('is-clipped'));
  toggle.hidden = false;
  toggle.textContent = '+99';
  const first = chips[0].offsetTop;
  const rest = chips.filter((chip) => chip.offsetTop > first + 2);
  if (!rest.length) { toggle.hidden = true; return; }
  // A chip is not a whole number of pixels high (about 26.5: a 1.5 px border and the font's line height). offsetHeight
  // rounds that to 26, which cut the bottom off every chip (forum 51337 #54), so the row is measured exactly and rounded up.
  const top = list.getBoundingClientRect().top;
  const row = Math.ceil(Math.max(...chips.filter((chip) => chip.offsetTop <= first + 2).map((chip) => chip.getBoundingClientRect().bottom)) - top);
  if (tagsOpen) {
    toggle.textContent = t.fewerTags;
    toggle.title = t.showFewerTags;
    toggle.setAttribute('aria-label', t.showFewerTags);
  } else {
    list.classList.remove('is-open');
    list.style.setProperty('--jd-row', `${row}px`);
    rest.forEach((chip) => chip.classList.add('is-clipped'));
    toggle.textContent = `+${rest.length}`;
    toggle.title = t.showMoreTags(rest.length);
    toggle.setAttribute('aria-label', t.showMoreTags(rest.length));
  }
  toggle.setAttribute('aria-expanded', String(tagsOpen));
}

// ---- paper drawer ----

const BASE = PAPER_DRAWER.toLowerCase();
/** "paper drawer/work" as "Work"; Joplin keeps tags in lower case. */
const drawerShown = (tag) => { const name = drawerName(tag); return name ? name[0].toUpperCase() + name.slice(1) : t.paperDrawer; };
/** The note's drawer tag, or ''. */
const paperOf = (c) => c.tags.find(isPaperDrawer) || '';

// The Paper drawer is always there, also before the first paper, so people find it. Once open, its small drawers follow.
function paperChips() {
  const cards = inFolder();
  const open = state.paper;
  const count = (selected) => cards.filter((c) => inDrawer(c.tags, selected)).length;
  const pick = (value) => () => { state.paper = value; renderAll(true); };
  const chip = (text, on, go, extra = '', path = null, n = 0) => h('button', { type: 'button', class: `jd-chip jd-paper-chip${extra}`, 'aria-pressed': String(on),
    onclick: (e) => { e.stopPropagation(); go(); } },
  on ? '✓ ' : '', path ? icon(path) : null, text, n ? h('span', { class: 'jd-chip-count', text: String(n) }) : null);
  const out = [chip(t.paperDrawer, open === BASE, pick(open ? '' : BASE), '', TRAY, count(BASE))];
  // On a phone the closed Paper drawer lives in the "More" menu; once it is open its chips are here.
  if (!open) return compact && compact.matches ? [] : out;
  const small = [...new Set([...state.drawers, ...cards.flatMap((c) => c.tags.filter((tag) => drawerName(tag)))])]
    .sort((a, b) => drawerName(a).localeCompare(drawerName(b)));
  for (const tag of small) out.push(chip(drawerShown(tag), open === tag, pick(open === tag ? BASE : tag), ' is-small-drawer', null, count(tag)));
  const add = chip(t.newDrawer, false, () => showNewDrawer(add), ' is-small-drawer', PLUS);
  return [...out, add];
}

// The webview has no window.prompt, so the name is asked in a small menu.
function showNewDrawer(anchor, onMade) {
  closeMenu();
  const input = h('input', { type: 'text', class: 'menu-time', placeholder: t.newDrawerPlaceholder, 'aria-label': t.newDrawerName });
  const make = async () => {
    if (!input.value.trim()) return input.focus();
    closeMenu();
    try {
      const tag = await post({ type: 'newDrawer', name: input.value });
      if (!state.drawers.includes(tag)) state.drawers.push(tag);
      if (onMade) return onMade(tag);
      state.paper = tag;
      renderAll(true);
    } catch { toast(t.failed); }
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); make(); } });
  const menu = h('div', { class: 'card-menu', role: 'dialog', 'aria-label': t.newDrawerName },
    h('label', { class: 'menu-pick' }, t.newDrawerName, input),
    h('button', { type: 'button', class: 'menu-set', onclick: make }, t.create));
  showMenu(menu, anchor);
  input.focus();
}

// What the drawer does: in full while it is empty, as a closable tip above the papers.
function paperIntro(tip) {
  const box = h('section', { class: `jd-paper-intro${tip ? ' is-tip' : ''}` },
    h('div', { class: 'jd-paper-intro-head' }, icon(TRAY), h(tip ? 'strong' : 'h2', { text: t.intro.title })),
    tip ? null : h('p', { class: 'jd-paper-intro-lead', text: t.intro.lead }),
    h('ul', {}, t.intro.points.map((text) => h('li', { text }))),
    h('p', { class: 'jd-paper-intro-phone', text: t.intro.phone }));
  if (tip) {
    box.prepend(h('button', { type: 'button', class: 'jd-act jd-paper-intro-close', title: t.tipClose, 'aria-label': t.tipClose,
      onclick: () => { state.paperTipClosed = true; box.remove(); post({ type: 'closePaperTip' }).catch(() => {}); } }, '✕'));
  }
  return box;
}

// Where else JotDrop runs, on the plain board: the Android app, until the card is closed or the account has that app.
function phoneCard() {
  const box = h('section', { class: 'jd-paper-intro is-tip', 'aria-label': t.phoneCard.title },
    h('div', { class: 'jd-paper-intro-head' }, icon(PHONE), h('strong', { text: t.phoneCard.title })),
    h('p', { text: t.phoneCard.text }),
    h('button', { type: 'button', class: 'jd-chip', onclick: () => post({ type: 'androidApp' }).catch(() => toast(t.failed)) }, t.phoneCard.get), ' ',
    h('button', { type: 'button', class: 'jd-chip', onclick: () => { state.phoneCard = false; box.remove(); post({ type: 'closePhoneCard' }).catch(() => {}); } }, t.phoneCard.close));
  return box;
}

function dayShown(day) {
  if (locale.startsWith('en')) return shortDate(day);
  const [y, m, d] = day.split('-').map(Number);
  try { return new Date(y, m - 1, d).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return shortDate(day); }
}

// The words say expired or not; the dashed border only adds emphasis (colour-blind safe).
function expiresEl(c) {
  const badge = expiresBadge(c.expires);
  if (!badge) return null;
  return h('p', { class: `card-reminder card-expires${badge.expired ? ' is-overdue' : ''}`, text: `📅 ${(badge.expired ? t.expired : t.expires)(dayShown(c.expires))}` });
}

function paperButton(c) {
  const button = h('button', { type: 'button', class: 'jd-act', title: t.paperDrawer, 'aria-label': t.paperDrawer, 'aria-haspopup': 'dialog',
    onclick: (e) => { e.stopPropagation(); showPaper(button, c); } }, icon(TRAY));
  return button;
}

// Drawer, expiry date and warning for one note. A new date warns a week before unless changed; a date that is
// already there keeps its reminder.
function showPaper(anchor, c, drawerChoice) {
  closeMenu();
  const current = drawerChoice || paperOf(c) || BASE;
  const drawers = [...new Set([BASE, ...state.drawers, current])].sort((a, b) => (a === BASE ? -1 : b === BASE ? 1 : drawerName(a).localeCompare(drawerName(b))));
  const drawer = h('select', { class: 'menu-time', 'aria-label': t.drawer },
    drawers.map((tag) => h('option', { value: tag, text: drawerShown(tag), selected: tag === current })),
    h('option', { value: '+', text: `+ ${t.newDrawer}` }));
  drawer.addEventListener('change', () => {
    if (drawer.value !== '+') return;
    showNewDrawer(anchor, (tag) => showPaper(anchor, c, tag));
  });
  const date = h('input', { type: 'date', class: 'menu-time', 'aria-label': t.expiresOn, value: c.expires || '' });
  const warn = h('select', { class: 'menu-time', 'aria-label': t.warnMe },
    h('option', { value: '', text: t.warnNone }),
    WARN_OPTIONS.map((o) => h('option', { value: o.key, text: t.warn[o.key], selected: !c.expires && o.key === DEFAULT_WARN })));
  const save = () => {
    closeMenu();
    update({ type: 'setPaper', id: c.id, drawer: drawer.value, expires: date.value, warn: warn.value }, t.paperSaved);
  };
  const menu = h('div', { class: 'card-menu menu-paper', role: 'dialog', 'aria-label': t.paperDrawer },
    h('label', { class: 'menu-pick' }, t.drawer, drawer),
    h('label', { class: 'menu-pick' }, t.expiresOn, date),
    h('label', { class: 'menu-pick' }, t.warnMe, warn),
    h('p', { class: 'menu-note', text: t.warnHint }),
    h('button', { type: 'button', role: 'menuitem', class: 'menu-set', onclick: save }, t.save),
    paperOf(c) || c.expires ? h('button', { type: 'button', role: 'menuitem', onclick: () => { closeMenu(); update({ type: 'setPaper', id: c.id, drawer: '' }, t.tookOut); } }, t.takeOut) : null);
  showMenu(menu, anchor);
}

function columnCount() {
  const width = els.grid.clientWidth || window.innerWidth;
  const min = width < 600 ? 150 : 230;
  return Math.max(1, Math.min(6, Math.floor((width + 12) / (min + 12))));
}

// Only the cards near the screen exist: more are fetched and added while scrolling. A re-render keeps as many as
// were showing, so the page does not jump; `fromTop` is for a new filter or search.
async function renderGrid(fromTop) {
  if (fromTop) { releaseTaskHeightHold(); releaseTaskScroll(); }
  const token = ++renderToken;
  const deferWhilePressing = () => {
    setTimeout(() => { if (token === renderToken) renderGrid(fromTop); }, 100);
  };
  if (pendingDrag || drag) return deferWhilePressing();
  const cards = visibleCards();
  const pinned = sortCards(cards.filter((c) => c.pinned));
  const others = sortCards(cards.filter((c) => !c.pinned));
  const all = [...pinned, ...others];
  els.count.textContent = t.notes(cards.length);
  noteCount = cards.length;
  renderSearchHint();
  const count = fromTop ? Math.min(PAGE, all.length) : Math.min(Math.max(PAGE, shown, restore ? restore.shown : 0), all.length);
  const needed = all.slice(0, count);
  if (needed.some((card) => (previews.get(card.id) || {}).updated !== card.updated)) {
    try {
      await ensurePreviews(needed);
    } catch {
      toast(t.failed);
      return;
    }
  }
  if (token !== renderToken) return;
  // Preview loading can finish after a new press has begun; keep its touch target attached.
  if (pendingDrag || drag) return deferWhilePressing();
  const scroller = boardScroller();
  const hold = taskScrollHold;
  const y = hold ? hold.y : scroller.scrollTop;
  columnsShown = columnCount();
  const box = () => {
    const el = h('div', { class: 'jd-cols' });
    el.append(...Array.from({ length: columnsShown }, () => h('div', { class: 'jd-col' })));
    return el;
  };
  boxes = { pinned: box(), others: box() };
  const parts = [];
  // An empty drawer explains itself; a filled one shows a tip until it is closed.
  const emptyDrawer = state.paper && !cards.length && !state.query.trim() && !state.tag && !state.archive;
  if (emptyDrawer) parts.push(paperIntro(false));
  else if (state.paper && cards.length && !state.paperTipClosed) parts.push(paperIntro(true));
  else if (state.phoneCard && cards.length && !state.paper && !state.archive && !state.query.trim() && !state.tag) parts.push(phoneCard());
  if (pinned.length) parts.push(h('h2', { class: 'jd-section', text: t.pinned }), boxes.pinned);
  if (pinned.length && others.length) parts.push(h('h2', { class: 'jd-section', text: t.others }));
  if (others.length) parts.push(boxes.others);
  if (!cards.length && !emptyDrawer) parts.push(h('p', { class: 'jd-empty', text: state.archive ? t.archiveEmpty : (state.cards.length ? t.noMatch : t.noNotes) }));
  coverObserver?.disconnect();
  coverObserver = null;
  els.grid.replaceChildren(...parts);
  for (const preview of cardPreviews.values()) preview.destroy();
  cardPreviews.clear();
  order = all;
  shown = 0;
  place(count);
  refreshDraggedCard();
  if (restore) restoreBoardScroll(scroller, restore.y);
  else if (fromTop) scroller.scrollTop = 0;
  else restoreBoardScroll(scroller, y, hold);
  // Photos load after this, so the opened card itself is put back where it was and held there; a board built again keeps the hold.
  if (restore && restore.id) holdCard(restore.id, restore.top);
  else if (fromTop) releaseCard();
  else if (held) holdCard(held.id, held.top);
  restore = null;
  revealBoard();
  loadMore();
  viewDirty = true;
  scheduleRemember();
}

// Puts a card at `top` on the screen and keeps it there while the columns still change height. The browser's own scroll
// anchoring holds the first text in view instead, so a photo that loads in the card itself pushed its top edge off the screen.
function holdCard(id, top) {
  releaseCard();
  const card = els.grid.querySelector(`[data-id="${id}"]`);
  if (!card) return;
  const scroller = boardScroller();
  const settle = () => {
    if (!card.isConnected) return releaseCard();
    scroller.scrollTop += card.getBoundingClientRect().top - top;
  };
  settle();
  // A resize observer runs after layout and before the screen is drawn, so nothing is seen to jump.
  const observer = new ResizeObserver(settle);
  for (const el of [document.getElementById('jotdrop-root'), ...els.grid.querySelectorAll('.jd-col')]) observer.observe(el);
  held = { id, top, observer, timer: setTimeout(releaseCard, HOLD_MS) };
}

function releaseCard() {
  if (!held) return;
  held.observer.disconnect();
  clearTimeout(held.timer);
  held = null;
}

function revealBoard() {
  document.documentElement.classList.remove('jd-restoring');
}

// Keep-style stacking: every card goes to the shortest column, so newest stays near the top.
function place(count) {
  for (const card of order.slice(shown, shown + count)) {
    const cols = [...(card.pinned ? boxes.pinned : boxes.others).children];
    let best = cols[0];
    for (const col of cols) if (col.offsetHeight < best.offsetHeight) best = col;
    best.append(cardEl(card));
    cardPreviews.get(card.id)?.fit();
  }
  shown += count;
}

async function loadMore() {
  if (loadingMore || shown >= order.length) return;
  if (els.more.getBoundingClientRect().top > boardViewportBottom() + 800) return;
  loadingMore = true;
  const token = renderToken;
  try {
    await ensurePreviews(order.slice(shown, shown + PAGE));
    if (token === renderToken) place(Math.min(PAGE, order.length - shown));
  } catch {
    toast(t.failed);
    return;
  } finally {
    loadingMore = false;
  }
  loadMore();
}

const MAX_FILE_CHIP_PREVIEW_LINES = 5;
// Source rows can wrap, so use the lines actually shown on this card at its current width.
function previewBodyLines(preview) {
  const textLines = (node) => {
    const style = getComputedStyle(node);
    const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.45;
    return Math.max(1, Math.round(node.getBoundingClientRect().height / lineHeight));
  };
  let lines = 0;
  for (const row of preview.children) {
    if (row.classList.contains('jd-card-table')) {
      lines += row.querySelectorAll('tr').length;
      const more = row.querySelector('.jd-table-more');
      if (more) lines += textLines(more);
    } else {
      const text = row.querySelector('[data-preview-task-text]') || row;
      lines += textLines(text);
    }
    if (lines > MAX_FILE_CHIP_PREVIEW_LINES) break;
  }
  return lines;
}

function cardEl(c) {
  const shownNote = previews.get(c.id) || { body: '', image: null };
  const visibleImage = state.showCardImages && shownNote.image;
  const webBoard = location.protocol === 'about:' && !desktopBoard();
  const body = webBoard ? (shownNote.audioLinks || []).reduce((text, link) => text.replace(link, ''), shownNote.body || '') : shownNote.body;
  const lines = previewLines(body, c.title, Infinity, Infinity);
  // One chip per site: three links to the same site would show three identical chips.
  const hosts = new Set();
  const urls = noteUrls(body).filter((url) => !hosts.has(urlHost(url)) && hosts.add(urlHost(url))).slice(0, 3);
  // Without a title or a photo the card starts with the note's text, which has to keep clear of the pin (forum 51337 #57).
  const untitled = !c.title && !visibleImage;
  // With images off, a note that has only a photo is not an empty note.
  const nameless = shownNote.image ? t.image : t.empty;
  const card = h('article', { class: `note-card note-${c.color}${c.pinned ? ' is-pinned' : ''}${visibleImage ? ' has-cover' : ''}${untitled ? ' jd-untitled' : ''}`, tabindex: 0, 'data-id': c.id, 'aria-label': c.title || nameless },
    h('span', { class: 'card-paper', 'aria-hidden': 'true' }),
    h('span', { class: 'card-tape', 'aria-hidden': 'true' }));
  card.style.setProperty('--tilt', tiltFor(c.id));
  if (visibleImage) card.append(cover(visibleImage));
  // A to-do made in Joplin keeps its box in front of the title (forum 51337, 20 Nov).
  // A note that only got a reminder from this board (it turns into a to-do behind the scenes) stays a plain card.
  if (c.isTodo && !c.madeTodo && c.title) {
    card.append(h('div', { class: `jd-todo-head${c.done ? ' is-done' : ''}` },
      h('button', { type: 'button', class: 'jd-check', role: 'checkbox', 'aria-checked': String(c.done), 'aria-label': c.done ? t.todoUncheck : t.todoCheck,
        onclick: (e) => { e.stopPropagation(); update({ type: 'toggleTodo', id: c.id, done: !c.done }); } }, checkboxIcon(c.done)),
      h('h3', { text: c.title })));
  } else if (c.title) card.append(h('h3', { text: c.title }));
  if (shownNote.audio && !webBoard) card.append(cardAudio(shownNote.audio));
  let preview;
  let filesEl;
  if (lines.length) {
    preview = h('div', { class: 'note-preview' });
    card.append(preview);
    // Only tasks: a checklist card. Tasks and other text: a mixed card, its tasks with real boxes too, in the note's
    // own order (JotDrop design kaarten-en-lijsten, part 5).
    const isTask = (line) => line.line !== undefined, isMeta = (line) => !line.table && (!line.text.trim() || tagOnly(line.text));
    cardPreviews.set(c.id, cardPreview(preview, lines, {
      isTask, isMeta, isChecked: (line) => line.checked, level: (line) => line.level || 0,
      lingering: (line) => justTicked?.id === c.id && justTicked.line === line.line ? Math.max(0, TICK_SHOWN_MS - (performance.now() - justTicked.at)) : 0,
      atomic: (line) => Boolean(line.table),
      render: (line) => line.table ? cardTable(document, line.table, { plain: cellPlain, more: t.tableMore })
        : !isTask(line) ? h('div', { class: `jd-line${line.level ? ` jd-level-${line.level}` : ''}`, text: line.text || ' ' })
        : task(c, line),
      // "+3 more", "+3 checked items", or both in one line: "+5 more (3 checked)" (#41). A tap on it is a tap on the card.
      countLabel: (more, checked) => more ? t.moreTasks(more, checked) : t.checkedItems(checked),
      changed: () => { if (filesEl) filesEl.hidden = !state.showCardDetails && previewBodyLines(preview) > MAX_FILE_CHIP_PREVIEW_LINES; },
    }));
  }
  const files = (shownNote.files || []).filter((file) => webBoard || !file.audio);
  if (files.length) {
    filesEl = fileChips(c, files);
    filesEl.hidden = !state.showCardDetails && Boolean(preview);
    card.append(filesEl);
  }
  if (!c.title && !lines.length && !visibleImage && !shownNote.audio && !files.length) card.append(h('p', { class: 'jd-muted', text: nameless }));
  const expires = expiresEl(c);
  if (expires) card.append(expires);
  if (c.isTodo && c.due) card.append(dueBadge(c));
  // A word, not only an icon or a colour (colour-blind safe), like the website's mark.
  if (c.listLink) card.append(h('p', { class: 'card-reminder card-listlink', text: `🔗 ${t.liveBadge}` }));
  // At most four #tags on a card, then "+N", like the website and the Obsidian plugin: many tags made the cards long (forum 51337, 20 Nov). The paper drawer chip always stays.
  const plainTags = c.tags.filter((tag) => !isPaperDrawer(tag));
  const hiddenTags = plainTags.slice(MAX_TAG_CHIPS).map((tag) => `#${tag}`);
  const chips = [
    ...c.tags.filter((tag) => isPaperDrawer(tag) || (state.showCardDetails && plainTags.indexOf(tag) < MAX_TAG_CHIPS)).map((tag) => (isPaperDrawer(tag)
      ? h('span', { class: 'jd-tagchip jd-drawerchip' }, icon(TRAY), drawerShown(tag))
      : h('span', { class: 'jd-tagchip', title: `#${tag}`, text: `#${tag}` }))),
    ...(state.showCardDetails && hiddenTags.length ? [h('span', { class: 'jd-tagchip jd-tagmore', title: hiddenTags.join(' '), 'aria-label': t.moreTagsOnCard(hiddenTags.join(' ')), text: `+${hiddenTags.length}` })] : []),
    ...(state.showCardDetails ? urls.map((url) => h('a', { class: 'link-chip', href: url, title: url, draggable: 'false',
      onclick: (e) => { e.preventDefault(); e.stopPropagation(); post({ type: 'openUrl', url }).catch(() => toast(t.failed)); } }, icon(LINK), h('span', { class: 'link-chip-label', text: urlHost(url) }))) : []),
  ];
  if (chips.length) card.append(h('div', { class: 'jd-chips' }, chips));
  card.append(
    h('button', { type: 'button', class: 'card-pin', 'aria-pressed': String(c.pinned), title: c.pinned ? t.unpin : t.pin, 'aria-label': c.pinned ? t.unpin : t.pin,
      onclick: (e) => { e.stopPropagation(); undoable(c, 'setPinned', 'pinned', c.pinned ? t.unpinnedNote : t.pinnedNote); } }, icon(PIN, c.pinned)),
    h('div', { class: 'card-actions' }, colorButton(c), reminderButton(c), paperButton(c), shareButton(c), askButton(c, shownNote.askFiles), archiveButton(c), canDraw() && shownNote.image && shownNote.image.drawing ? drawButton(c, shownNote.image) : null));
  // A release after dragging must not activate a link, preview button or checkbox inside the card.
  card.addEventListener('click', (e) => { if (swallowClick) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  card.addEventListener('click', (e) => {
    if (swallowClick || e.target.closest('button, a, input, audio, .card-menu')) return;
    openCard(c.id);
  });
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target === card) openCard(c.id);
  });
  return card;
}

// The board remembers where it was, so coming back from the note lands on the same card, with the same search,
// notebook, tag and archive filters (forum 51337, 20 Nov: they were reset).
function currentView() {
  const view = { query: state.query, folderId: state.folderId, tag: state.tag, paper: state.paper, archive: state.archive };
  // The cards a search shows go along, so the board can show the same ones when it comes back (forum 51337 #46).
  if (state.query.trim()) view.found = order.map((c) => c.id);
  return view;
}

function rememberBoardPosition() {
  if (!els || openingCard) return;
  const scroller = boardScroller();
  const viewportTop = desktopBoard() ? scroller.getBoundingClientRect().top : 0;
  const viewportBottom = boardViewportBottom();
  let anchor = null;
  for (const column of els.grid.querySelectorAll('.jd-col')) {
    let low = 0;
    let high = column.children.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (column.children[middle].getBoundingClientRect().bottom <= viewportTop) low = middle + 1;
      else high = middle;
    }
    const card = column.children[low];
    if (!card) continue;
    const rect = card.getBoundingClientRect();
    if (rect.top >= viewportBottom) continue;
    if (!anchor || rect.top < anchor.top) anchor = { id: card.dataset.id, top: rect.top };
  }
  const message = { type: 'remember', revision: appliedOpenRevision, at: performance.timeOrigin + performance.now(), id: anchor?.id || '', top: anchor?.top || 0, y: scroller.scrollTop, shown };
  if (viewDirty) { message.view = currentView(); viewDirty = false; }
  post(message).catch(() => { if (message.view) viewDirty = true; });
}

function scheduleRemember() {
  clearTimeout(rememberTimer);
  if (performance.now() - lastRememberAt > 150) {
    lastRememberAt = performance.now();
    rememberBoardPosition();
  }
  rememberTimer = setTimeout(flushRemember, 150);
}

function flushRemember() {
  clearTimeout(rememberTimer);
  rememberTimer = 0;
  lastRememberAt = performance.now();
  rememberBoardPosition();
}

function cardAudio(src) {
  const audio = h('audio', { class: 'card-audio', controls: true, preload: 'metadata', src });
  // The player keeps presses on its controls to itself: the board only sees it take the focus. Keyboard focus is left
  // out, it opens nothing by itself.
  audio.addEventListener('focus', () => { if (!audio.matches(':focus-visible')) openPlayer = audio; });
  // Play, pause, a new speed or a seek mean the press did its job and nothing stays open. The player lets go of the focus
  // then, so the next press on it takes the focus again and counts. A volume change leaves the desktop slider out;
  // without a mouse there is no slider.
  const done = () => {
    if (openPlayer !== audio) return;
    openPlayer = null;
    audio.blur();
  };
  for (const type of ['play', 'ratechange', 'seeked', 'blur']) audio.addEventListener(type, done);
  audio.addEventListener('pause', () => { if (!audio.ended) done(); });
  audio.addEventListener('volumechange', () => { if (!matchMedia('(hover: hover)').matches) done(); });
  return audio;
}

function openCard(id) {
  clearTimeout(reloadTimer);
  clearTimeout(rememberTimer);
  openingCard = true;
  const y = boardScroller().scrollTop;
  const card = els.grid.querySelector(`[data-id="${id}"]`);
  const top = card ? card.getBoundingClientRect().top : 0;
  post({ type: 'open', at: performance.timeOrigin + performance.now(), id, y, top, shown, view: currentView() }).catch(() => { openingCard = false; toast(t.failed); });
}

// Only the paper turns a little, never the text (Eric's rule from the website); the same note always gets the same angle.
function tiltFor(id) {
  let n = 0;
  for (const ch of id) n = (n * 31 + ch.charCodeAt(0)) % 997;
  return `${((n % 13) - 6) / 10}deg`;
}

function task(c, line) {
  // The same drawn box on every platform, with a tick for the checked state.
  const row = h('div', { class: `jd-task${line.checked ? ' is-done' : ''}${line.level ? ` jd-level-${line.level}` : ''}` },
    h('button', { type: 'button', class: 'jd-check', role: 'checkbox', 'aria-checked': String(line.checked), 'aria-label': line.text,
      onclick: (e) => {
        e.stopPropagation();
        tick(c, line, row);
      } }, checkboxIcon(line.checked)),
    h('span', { text: line.text, 'data-preview-task-text': '' }));
  return row;
}

// With "Move checked items to the bottom" a ticked task moves in the note (JotDrop design kaarten-en-lijsten, part 6).
// It is struck through in its own place first; then the card shows the new order. Until then the card keeps its old
// edit time, so another tap on it meanwhile is refused instead of hitting the wrong line.
async function tick(c, line, row) {
  const at = performance.now();
  const scrollHold = holdTaskScroll(c.id);
  if (!line.checked) holdTaskCardHeight(c.id);
  justTicked = line.checked ? undefined : { id: c.id, line: line.line, at };
  try {
    const answer = await post({ type: 'toggleTask', id: c.id, line: line.line, checked: !line.checked, expectedUpdated: c.updated });
    if (answer.line === line.line || line.checked) { replaceCard(answer.card); settleTaskScroll(scrollHold); return; }
    justTicked = { id: c.id, line: answer.line, at };
    row.classList.add('is-done');
    const box = row.querySelector('.jd-check');
    box.replaceChildren(checkboxIcon(true));
    box.setAttribute('aria-checked', 'true');
    setTimeout(() => { replaceCard(answer.card); settleTaskScroll(scrollHold); }, Math.max(0, TICK_SHOWN_MS - (performance.now() - at)));
  } catch (error) {
    if (!line.checked && taskHeightHold) {
      taskHeightHold.delete(c.id);
      if (!taskHeightHold.size) releaseTaskHeightHold();
    }
    toast(String(error && error.message).includes('changed') ? t.changed : t.failed);
    await load();
    settleTaskScroll(scrollHold);
  }
}

// Like the website, Obsidian and Android: up to three files as chips with name and size, the rest as "+ N files".
// On the desktop a chip opens the file in the computer's own app; on a phone it opens the note, where Joplin shows it.
// "+ N files" passes through to the card click: the note shows them all.
const FILE_CHIPS_VISIBLE = 3;
function fileChips(c, files) {
  const desktop = document.documentElement.dataset.platform === 'desktop';
  const chips = files.slice(0, FILE_CHIPS_VISIBLE).map((file) => {
    const label = file.size ? `${t.openFile(file.name)}, ${sizeText(file.size)}` : t.openFile(file.name);
    return h('button', { type: 'button', class: 'file-chip', title: label, 'aria-label': label,
      onclick: (e) => {
        e.stopPropagation();
        if (desktop) post({ type: 'openFile', id: file.id }).catch(() => toast(t.failed));
        else openCard(c.id);
      } },
    icon(FILE_ICONS[file.kind] || FILE_ICONS.file),
    h('span', { class: 'file-chip-name', text: file.name }),
    file.size ? h('span', { class: 'file-chip-size', text: `· ${sizeText(file.size)}` }) : null);
  });
  const rest = files.length - FILE_CHIPS_VISIBLE;
  return h('div', { class: 'jd-files' }, chips, rest > 0 ? h('span', { class: 'file-more', text: t.moreFiles(rest) }) : null);
}

function dueBadge(c) {
  const overdue = !c.done && c.due < Date.now();
  let when = '';
  try { when = new Date(c.due).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' }); } catch { when = new Date(c.due).toLocaleString(); }
  return h('p', { class: `card-reminder${overdue ? ' is-overdue' : ''}`, text: `${overdue ? `⚠ ${t.overdue}` : `⏰ ${t.due}`} ${when}` });
}

const coverFilePolicy = createCoverFilePolicy((url) => new Promise((resolve, reject) => {
  const probe = new Image();
  const finish = (settle) => {
    clearTimeout(timer);
    probe.onload = null;
    probe.onerror = null;
    settle();
  };
  const timer = setTimeout(() => finish(reject), 10000);
  probe.onload = () => finish(resolve);
  probe.onerror = () => finish(reject);
  probe.src = url;
}));
let coverObserver = null;
const coverFallbacks = new WeakMap();

function queueCoverFallback(img, fallback) {
  if (typeof IntersectionObserver !== 'function') return fallback();
  const card = img.parentElement;
  const rect = card.getBoundingClientRect();
  const top = desktopBoard() ? boardScroller().getBoundingClientRect().top : 0;
  if (rect.bottom >= top - 300 && rect.top <= boardViewportBottom() + 300) return fallback();
  if (!coverObserver) {
    coverObserver = new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        const load = coverFallbacks.get(entry.target);
        coverFallbacks.delete(entry.target);
        load?.();
      }
    }, { root: desktopBoard() ? boardScroller() : null, rootMargin: '300px 0px' });
  }
  coverFallbacks.set(card, fallback);
  coverObserver.observe(card);
}

function cover(image) {
  const webBoard = location.protocol === 'about:' && !desktopBoard();
  const img = h('img', { class: 'card-cover', alt: '', loading: 'lazy' });
  const frame = h('div', { class: `card-cover-frame${webBoard ? ' web-cover' : ''}` }, img);
  const remove = () => {
    coverObserver?.unobserve(frame);
    coverFallbacks.delete(frame);
    frame.closest('.note-card')?.classList.remove('has-cover');
    frame.remove();
  };
  // Native Android loads its resource files directly in the board WebView.
  // Keep the original image/error path; only Joplin Web needs the byte bridge.
  if (document.documentElement.dataset.platform === 'mobile' && location.protocol === 'file:') {
    img.addEventListener('error', async () => {
      if (img.dataset.fallback) return remove();
      img.dataset.fallback = '1';
      try { img.src = await post({ type: 'imageData', id: image.id }); } catch { remove(); }
    });
    img.src = image.url;
    return frame;
  }
  if (webBoard) coverFilePolicy.failed(image.url);
  img.addEventListener('load', () => {
    if (!webBoard || img.dataset.fallback !== '1' || img.dataset.thumbnail || !/^image\/(?:png|jpeg|webp|bmp)$/i.test(image.mime || '')) return;
    img.dataset.thumbnail = 'pending';
    const remember = () => {
      if (!img.isConnected || !img.naturalWidth || !img.naturalHeight) return;
      try {
        let thumbnail = '';
        if (/^image\/(?:png|jpeg|webp)$/i.test(image.mime || '') && Math.max(img.naturalWidth, img.naturalHeight) <= 800 && img.src.length <= 256 * 1024) {
          thumbnail = img.src;
        } else {
          const scale = Math.min(1, 800 / Math.max(img.naturalWidth, img.naturalHeight));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          thumbnail = canvas.toDataURL('image/webp', 0.82);
        }
        if (thumbnail.length <= 512 * 1024) post({ type: 'cacheCoverThumbnail', id: image.id, thumbnail }).catch(() => {});
      } catch { /* A cover that cannot be drawn still displays normally. */ }
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(remember, { timeout: 2000 });
    else setTimeout(remember, 0);
  });
  const fallback = async () => {
    if (!img.isConnected || img.dataset.fallback) return;
    img.dataset.fallback = '1';
    coverObserver?.unobserve(img.parentElement);
    coverFallbacks.delete(img.parentElement);
    try {
      if (webBoard) {
        const result = await post({ type: 'coverData', id: image.id, mime: image.mime });
        if (img.isConnected) {
          if (result.thumbnail) img.dataset.thumbnail = 'cached';
          img.src = result.url;
        }
      } else {
        const url = await post({ type: 'imageData', id: image.id, mime: image.mime });
        if (img.isConnected) img.src = url;
      }
    } catch { remove(); }
  };
  img.addEventListener('error', () => {
    if (img.dataset.fallback) return remove();
    if (webBoard) coverFilePolicy.failed(img.src);
    fallback();
  });
  if (!webBoard) {
    if (image.url) img.src = image.url;
    else queueCoverFallback(img, fallback);
    return frame;
  }
  coverFilePolicy.route(image.url).then((route) => {
    if (!img.isConnected) return;
    if (route === 'fallback') queueCoverFallback(img, fallback);
    else img.src = image.url;
  }).catch(() => remove());
  return frame;
}

function colorButton(c) {
  const button = h('button', { type: 'button', class: 'jd-act', title: t.color, 'aria-label': t.color, 'aria-haspopup': 'menu',
    onclick: (e) => { e.stopPropagation(); showColors(button, c); } }, icon(PALETTE));
  return button;
}

function archiveButton(c) {
  const label = c.archived ? t.unarchive : t.archive;
  return h('button', { type: 'button', class: 'jd-act', title: label, 'aria-label': label,
    onclick: (e) => { e.stopPropagation(); undoable(c, 'setArchived', 'archived', c.archived ? t.unarchived : t.archived); } }, icon(c.archived ? UNBOX : BOX));
}

function reminderButton(c) {
  const button = h('button', { type: 'button', class: 'jd-act', title: t.remind, 'aria-label': t.remind, 'aria-haspopup': 'menu',
    onclick: (e) => { e.stopPropagation(); showReminders(button, c); } }, icon(BELL));
  return button;
}

function at(days, hour) {
  const when = new Date();
  when.setDate(when.getDate() + days);
  when.setHours(hour, 0, 0, 0);
  return when;
}

function showReminders(anchor, c) {
  closeMenu();
  const menu = h('div', { class: 'card-menu', role: 'menu' });
  const set = (due) => { closeMenu(); update({ type: 'setReminder', id: c.id, due }); };
  const choice = (label, when) => {
    let hint = '';
    try { hint = when.toLocaleString(locale, { weekday: 'short', hour: '2-digit', minute: '2-digit' }); } catch { hint = when.toLocaleString(); }
    menu.append(h('button', { type: 'button', role: 'menuitem', onclick: () => set(when.getTime()) }, label, h('span', { class: 'menu-hint', text: hint })));
  };
  const evening = at(0, 18);
  if (evening.getTime() > Date.now()) choice(t.laterToday, evening);
  choice(t.tomorrow, at(1, 9));
  choice(t.nextWeek, at(((8 - new Date().getDay()) % 7) || 7, 9));
  const pad = (n) => String(n).padStart(2, '0');
  const start = c.due ? new Date(c.due) : at(1, 9);
  const input = h('input', { type: 'datetime-local', class: 'menu-time', 'aria-label': t.pickTime,
    value: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}T${pad(start.getHours())}:${pad(start.getMinutes())}` });
  menu.append(h('label', { class: 'menu-pick' }, t.pickTime, input),
    h('button', { type: 'button', role: 'menuitem', class: 'menu-set', onclick: () => { const when = new Date(input.value).getTime(); if (when) set(when); } }, t.setReminder));
  if (c.due) menu.append(h('button', { type: 'button', role: 'menuitem', onclick: () => set(0) }, t.removeReminder));
  // Joplin only asks for this permission in its own alarm screen, and a plugin cannot ask or check it.
  if (document.documentElement.dataset.platform === 'mobile') menu.append(h('p', { class: 'menu-note', text: t.reminderAndroid }));
  showMenu(menu, anchor);
}

function showMenu(menu, anchor) {
  menu.addEventListener('click', (e) => e.stopPropagation());
  document.body.append(menu);
  placeMenu(menu, anchor);
  openMenu = menu;
  menuAnchor = anchor;
}

function placeMenu(menu, anchor) {
  const r = anchor.getBoundingClientRect();
  menu.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - menu.offsetWidth - 8))}px`;
  const below = r.bottom + 4;
  menu.style.top = `${below + menu.offsetHeight > window.innerHeight ? Math.max(8, Math.min(r.top - 4, window.innerHeight - 8) - menu.offsetHeight) : below}px`;
}

function showColors(anchor, c) {
  closeMenu();
  const menu = h('div', { class: 'card-menu', role: 'menu' });
  COLOR_KEYS.forEach((key, i) => {
    const on = c.color === key;
    menu.append(h('button', { type: 'button', role: 'menuitemradio', 'aria-checked': String(on),
      onclick: (e) => { e.stopPropagation(); closeMenu(); if (!on) update({ type: 'setColor', id: c.id, color: key }); } },
    h('span', { class: `swatch note-${key}`, 'aria-hidden': 'true' }), t.colors[i], on ? h('span', { class: 'menu-check', text: '✓' }) : null));
  });
  showMenu(menu, anchor);
}

function closeMenu() {
  if (openMenu) openMenu.remove();
  openMenu = null;
}

// ---- Ask JotDrop ----

// kinds: the files of the card Ask JotDrop can send (from the preview). Version 2 adds an item only for a card with
// such a file: a recording to write out, a photo to read, a photo or PDF of a receipt.
function askButton(c, kinds = []) {
  const button = h('button', { type: 'button', class: 'jd-act', title: t.ask, 'aria-label': t.ask, 'aria-haspopup': 'menu',
    onclick: (e) => {
      e.stopPropagation();
      closeMenu();
      const note = { id: c.id, title: c.title, listLink: c.listLink };
      const go = (options) => () => { closeMenu(); askJotDrop.open({ note, ...options }); };
      const item = (label, options) => h('button', { type: 'button', role: 'menuitem', onclick: go(options) }, label);
      showMenu(h('div', { class: 'card-menu', role: 'menu' },
        item(t.askNote, {}),
        item(t.summarize, { summarize: true }),
        kinds.includes('audio') ? item(t.transcribe, { action: 'transcribe' }) : null,
        kinds.includes('image') ? item(t.readPhoto, { action: 'photo' }) : null,
        kinds.includes('image') || kinds.includes('pdf') ? item(t.receipt, { action: 'receipt' }) : null), button);
    } }, icon(SPARKLES));
  return button;
}

// ---- sharing by link (Joplin desktop with JotDrop Cloud) ----

function shareButton(c) {
  if (document.documentElement.dataset.platform !== 'desktop') return null;
  const button = h('button', { type: 'button', class: 'jd-act', title: t.share, 'aria-label': t.share, 'aria-haspopup': 'dialog',
    onclick: (e) => { e.stopPropagation(); showShare(button, c); } }, icon(SHARE));
  return button;
}

function ago(iso) {
  const seconds = Math.round((Date.now() - Date.parse(iso || '')) / 1000);
  if (!Number.isFinite(seconds)) return '';
  if (seconds < 60) return t.justNow;
  if (seconds < 3600) return t.minAgo(Math.floor(seconds / 60));
  if (seconds < 86400) return t.hrAgo(Math.floor(seconds / 3600));
  return dateShown(iso);
}

function dateShown(iso) {
  try { return new Date(iso).toLocaleDateString(locale); } catch { return new Date(iso).toLocaleDateString(); }
}

async function copyLink(address) {
  try { await post({ type: 'copy', text: address }); toast(t.copied); } catch { toast(t.failed); }
}

// A copy anyone can read, or a live list anyone can tick: the same choice as on the website and in Obsidian.
async function showShare(anchor, c) {
  closeMenu();
  const menu = h('div', { class: 'card-menu menu-share', role: 'dialog', 'aria-label': t.share }, h('p', { class: 'menu-note', text: t.loading }));
  showMenu(menu, anchor);
  let info;
  try { info = await post({ type: 'shareInfo', id: c.id }); } catch { if (openMenu === menu) closeMenu(); toast(t.failed); return; }
  if (openMenu !== menu) return;
  menu.replaceChildren();
  if (info.problem) {
    menu.append(h('p', { class: 'menu-note', text: info.problem }));
    placeMenu(menu, anchor);
    return;
  }
  if (!info.connected) {
    menu.append(h('p', { class: 'menu-note', text: t.connectFirst }),
      h('button', { type: 'button', class: 'menu-set', onclick: () => { closeMenu(); els.cloud.click(); } }, t.cloudOff));
    placeMenu(menu, anchor);
    return;
  }
  const kind = h('select', { class: 'menu-time', 'aria-label': t.shareKind },
    h('option', { value: 'copy', text: t.copyKind }),
    info.checklist ? h('option', { value: 'list', text: t.listKind }) : null);
  const explain = h('p', { class: 'menu-note' });
  const explained = () => { explain.textContent = kind.value === 'list' ? t.explainList : t.explainCopy; };
  kind.addEventListener('change', explained);
  explained();
  const days = h('select', { class: 'menu-time', 'aria-label': t.worksFor },
    [1, 7, 30, 0].map((n) => h('option', { value: String(n), text: t.days[n], selected: n === 7 })));
  const message = h('p', { class: 'menu-note', role: 'status' });
  const made = h('div', { class: 'menu-made' });
  const links = h('div', { class: 'menu-links' });
  const make = h('button', { type: 'button', class: 'menu-set', onclick: async () => {
    make.disabled = true;
    message.textContent = t.making;
    made.replaceChildren();
    try {
      const result = await post({ type: 'makeLink', id: c.id, kind: kind.value, days: Number(days.value) });
      if (result.problem) {
        message.textContent = result.problem;
        if (result.plusUrl) message.append(' ', h('button', { type: 'button', class: 'menu-inline', onclick: () => post({ type: 'openUrl', url: result.plusUrl }).catch(() => toast(t.failed)) }, t.plusSite));
        return;
      }
      const field = h('input', { type: 'text', class: 'menu-time menu-field', readonly: true, 'aria-label': t.linkField, value: result.address });
      made.append(field, h('button', { type: 'button', class: 'menu-set', onclick: () => copyLink(result.address) }, t.copy));
      message.textContent = t.made;
      if (kind.value === 'list') { c.listLink = true; scheduleReload(); }
      await showLinks(links, message, anchor);
    } catch { message.textContent = t.failed; } finally { make.disabled = false; if (openMenu === menu) placeMenu(menu, anchor); }
  } }, t.make);
  menu.append(...[
    h('label', { class: 'menu-pick' }, t.shareKind, kind),
    info.checklist ? null : h('p', { class: 'menu-note', text: t.noChecklist }),
    explain,
    h('label', { class: 'menu-pick' }, t.worksFor, days),
    make, message, made, links].filter(Boolean));
  renderLinks(links, info, message, anchor);
  placeMenu(menu, anchor);
}

async function showLinks(el, message, anchor) {
  const info = await post({ type: 'shareInfo', id: '' }).catch(() => null);
  if (info && info.connected) renderLinks(el, info, message, anchor);
}

// Your links on every device: copies with Copy and Remove, live lists with who ticked or added what.
function renderLinks(el, info, message, anchor) {
  el.replaceChildren();
  if (!info.links.length && !info.lists.length) return;
  const end = (link, kind) => async () => {
    try { await post({ type: 'endLink', linkId: link.id, kind }); message.textContent = t.gone; } catch { message.textContent = t.failed; }
    if (kind === 'list') scheduleReload();
    await showLinks(el, message, anchor);
    if (openMenu) placeMenu(openMenu, anchor);
  };
  const row = (title, lines, link, kind) => h('div', { class: 'menu-link' },
    h('strong', { text: title || t.untitled }),
    lines.map((line) => h('span', { text: line })),
    h('div', { class: 'menu-link-buttons' },
      link.address ? h('button', { type: 'button', onclick: () => copyLink(link.address) }, t.copy) : null,
      h('button', { type: 'button', onclick: end(link, kind) }, kind === 'list' ? t.endLink : t.remove)));
  el.append(h('h4', { class: 'menu-heading', text: t.yourLinks }),
    ...info.links.map((link) => row(link.title, [link.expiresAt ? t.ends(dateShown(link.expiresAt)) : t.untilRemoved], link, 'copy')),
    ...info.lists.map((link) => row(link.title, [
      `${t.live(link.expiresAt ? dateShown(link.expiresAt) : '', ago(link.updatedAt))}${link.here === false ? ` - ${t.notHere}` : ''}`,
      ...link.marks.map((mark) => `${(mark.added ? t.addedItem : t.ticked)(mark.by, mark.text)}, ${ago(new Date(mark.at).toISOString())}`),
    ], link, 'list')));
}

// ---- dragging ----

// One code path for mouse and finger. A mouse drag starts after a small move; a finger first holds still for a
// moment, because a finger that moves straight away is scrolling. The dragged card fades and the target card
// gets an outline; nothing shifts until the drop.
function setupDrag() {
  const HOLD_MS = 350;
  const MOUSE_SLOP = 8;
  const TOUCH_SLOP = 16;

  const cancelPending = () => {
    if (pendingDrag) clearTimeout(pendingDrag.timer);
    pendingDrag = null;
  };
  const begin = (from) => {
    // A redraw can replace the pressed card. Touch follows the card under the finger; a mouse keeps its original card.
    const hit = document.elementFromPoint(from.lastX, from.lastY);
    const el = from.source === 'touch'
      ? hit?.closest?.('.note-card')
      : els.grid.querySelector(`[data-id="${from.cardId}"]`);
    if (!el || !els.grid.contains(el)) return;
    const card = state.cards.find((c) => c.id === el.dataset.id);
    if (!card) return;
    const group = card.pinned ? 'pinned' : 'others';
    drag = { id: card.id, group, el, x: from.lastX, y: from.lastY, source: from.source, pointerId: from.pointerId, touchId: from.touchId, target: null, frame: 0, cancel: () => finish(false) };
    if (el.contains(document.activeElement)) document.activeElement.blur();
    el.classList.add('is-dragging');
    document.documentElement.classList.add('is-card-dragging');
    drag.frame = requestAnimationFrame(autoScroll);
  };
  const finish = (drop) => {
    if (!drag) return;
    const { id, group, el, target, frame } = drag;
    cancelAnimationFrame(frame);
    el.classList.remove('is-dragging');
    document.documentElement.classList.remove('is-card-dragging');
    showDrop(null);
    drag = null;
    // The click that ends a drag must not open the note.
    swallowClick = true;
    setTimeout(() => { swallowClick = false; }, 50);
    if (drop && target) moveCard(id, group, target);
  };

  const touchCard = (target) => {
    const el = target.closest?.('.note-card');
    if (!el || !els.grid.contains(el) || openMenu || closingPlayer || target.closest('.card-pin, .card-actions, input, select, textarea, audio')) return null;
    return state.cards.some((card) => card.id === el.dataset.id) ? el : null;
  };
  const touchById = (touches, id) => Array.from(touches).find((touch) => touch.identifier === id);

  // A touch uses touch events alone. Pointer events remain the mouse and pen path.
  els.grid.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') {
      if (touchCard(e.target) && e.target.closest('button, a, .jd-tagchip')) e.preventDefault();
      return;
    }
    const el = e.target.closest('.note-card');
    // With a menu open a press outside it only closes the menu (its click, above): it does not pick the card up either.
    const control = e.target.closest('button, a, input, select, textarea, audio');
    if (!el || openMenu || closingPlayer || e.button !== 0 || !e.isPrimary || (control && !control.matches('.file-chip, .link-chip'))) return;
    if (!state.cards.some((card) => card.id === el.dataset.id)) return;
    cancelPending();
    pendingDrag = { source: 'pointer', pointerId: e.pointerId, cardId: el.dataset.id, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, touch: e.pointerType !== 'mouse', timer: 0 };
    if (pendingDrag.touch) pendingDrag.timer = setTimeout(() => { const from = pendingDrag; pendingDrag = null; if (from?.source === 'pointer') begin(from); }, HOLD_MS);
  });
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    if (pendingDrag?.source === 'pointer' && pendingDrag.pointerId === e.pointerId) {
      pendingDrag.lastX = e.clientX;
      pendingDrag.lastY = e.clientY;
      if (Math.hypot(e.clientX - pendingDrag.x, e.clientY - pendingDrag.y) < (pendingDrag.touch ? TOUCH_SLOP : MOUSE_SLOP)) return;
      if (pendingDrag.touch) return cancelPending();
      const from = pendingDrag;
      pendingDrag = null;
      begin(from);
    }
    if (!drag || drag.source !== 'pointer' || drag.pointerId !== e.pointerId) return;
    drag.x = e.clientX;
    drag.y = e.clientY;
    aim();
  });
  document.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'touch') return;
    if (pendingDrag?.source === 'pointer' && pendingDrag.pointerId === e.pointerId) cancelPending();
    if (!drag || drag.source !== 'pointer' || drag.pointerId !== e.pointerId) return;
    drag.x = e.clientX;
    drag.y = e.clientY;
    aim();
    finish(true);
  });
  document.addEventListener('pointercancel', (e) => {
    if (e.pointerType === 'touch') return;
    if (pendingDrag?.source === 'pointer' && pendingDrag.pointerId === e.pointerId) cancelPending();
    if (drag?.source === 'pointer' && drag.pointerId === e.pointerId) finish(false);
  });

  const onTouchMove = (e) => {
    if (pendingDrag?.source === 'touch') {
      const touch = touchById(e.touches, pendingDrag.touchId);
      if (!touch || e.touches.length !== 1 || !e.cancelable || Math.hypot(touch.clientX - pendingDrag.x, touch.clientY - pendingDrag.y) >= TOUCH_SLOP) return cancelPending();
      pendingDrag.lastX = touch.clientX;
      pendingDrag.lastY = touch.clientY;
      return;
    }
    if (drag?.source !== 'touch') return;
    const touch = touchById(e.touches, drag.touchId);
    if (!touch || e.touches.length !== 1 || !e.cancelable) return finish(false);
    e.preventDefault();
    drag.x = touch.clientX;
    drag.y = touch.clientY;
    aim();
  };
  const onTouchEnd = (e) => {
    if (pendingDrag?.source === 'touch' && touchById(e.changedTouches, pendingDrag.touchId)) cancelPending();
    if (drag?.source !== 'touch') return;
    const touch = touchById(e.changedTouches, drag.touchId);
    if (!touch) return;
    drag.x = touch.clientX;
    drag.y = touch.clientY;
    aim();
    finish(true);
  };
  const onTouchCancel = (e) => {
    if (pendingDrag?.source === 'touch' && touchById(e.changedTouches, pendingDrag.touchId)) cancelPending();
    if (drag?.source === 'touch' && touchById(e.changedTouches, drag.touchId)) finish(false);
  };
  window.addEventListener('touchstart', (e) => {
    if (pendingDrag?.source === 'touch') cancelPending();
    if (drag?.source === 'touch') finish(false);
    if (e.touches.length !== 1) return;
    const touch = e.changedTouches[0];
    if (!touch || !touchCard(e.target)) return;
    cancelPending();
    pendingDrag = { source: 'touch', touchId: touch.identifier, x: touch.clientX, y: touch.clientY, lastX: touch.clientX, lastY: touch.clientY, timer: 0 };
    pendingDrag.timer = setTimeout(() => { const from = pendingDrag; pendingDrag = null; if (from?.source === 'touch') begin(from); }, HOLD_MS);
  }, { capture: true, passive: true });
  // Register before any press so the browser can let the active drag prevent its first move from scrolling.
  els.grid.addEventListener('touchmove', onTouchMove, { capture: true, passive: false });
  els.grid.addEventListener('touchend', onTouchEnd, { capture: true });
  els.grid.addEventListener('touchcancel', onTouchCancel, { capture: true });
  (desktopBoard() ? boardScroller() : window).addEventListener('scroll', () => { if (pendingDrag?.source === 'touch') cancelPending(); }, { passive: true });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { cancelPending(); finish(false); } });
  document.addEventListener('contextmenu', (e) => { if (pendingDrag || drag) e.preventDefault(); });
  document.addEventListener('dragstart', (e) => { if (e.target.closest && e.target.closest('.note-card')) e.preventDefault(); });
}

function aim() {
  const box = boxes[drag.group];
  const hit = document.elementFromPoint(drag.x, drag.y);
  let target = hit && hit.closest ? hit.closest('.note-card') : null;
  if (target && !box.contains(target)) target = null;
  if (!target || target.dataset.id === drag.id) {
    drag.target = null;
    return showDrop(null);
  }
  drag.target = target.dataset.id;
  showDrop(target);
}

function showDrop(el) {
  if (dropCard) dropCard.classList.remove('drop-target');
  dropCard = el || null;
  if (el) el.classList.add('drop-target');
}

function refreshDraggedCard() {
  if (!drag) return;
  const current = els.grid.querySelector(`[data-id="${drag.id}"]`);
  if (!current) return drag.cancel();
  if (current !== drag.el) {
    drag.el.classList.remove('is-dragging');
    drag.el = current;
    current.classList.add('is-dragging');
  }
  if (dropCard && !dropCard.isConnected) {
    drag.target = null;
    showDrop(null);
  }
}

function autoScroll() {
  if (!drag) return;
  const edge = 70;
  const scroller = boardScroller();
  const top = desktopBoard() ? scroller.getBoundingClientRect().top : 0;
  const bottom = boardViewportBottom();
  const push = drag.y < top + edge ? drag.y - (top + edge) : drag.y > bottom - edge ? drag.y - (bottom - edge) : 0;
  if (push) {
    scroller.scrollTop += push / 5;
    aim();
    loadMore();
  }
  drag.frame = requestAnimationFrame(autoScroll);
}

// Counts the notes a search or filter hides too, so clearing it never reshuffles them.
async function moveCard(id, group, targetId) {
  const pinned = group === 'pinned';
  const list = sortCards(state.cards.filter((c) => c.archived === state.archive && c.pinned === pinned));
  const ranks = planMove(list, id, targetId);
  if (!ranks.length) return;
  for (const { id: changed, rank } of ranks) state.cards.find((c) => c.id === changed).rank = rank;
  renderGrid();
  try {
    await post({ type: 'setRanks', ranks });
  } catch {
    toast(t.failed);
    lastData = '';
    await load();
  }
}

// ---- start ----

function start() {
  if (!document.getElementById('jotdrop-root') || typeof webviewApi === 'undefined') {
    setTimeout(start, 30);
    return;
  }
  // Joplin adds (and swaps) its theme after the page loads: on desktop as a <link> that loads later,
  // on mobile as a <style> in <body>. Look again when either appears and when a stylesheet finishes loading.
  applyTheme();
  const themeWatch = new MutationObserver(applyTheme);
  themeWatch.observe(document.head, { childList: true, subtree: true, characterData: true });
  themeWatch.observe(document.body, { childList: true });
  document.addEventListener('load', applyTheme, true);
  webviewApi.onMessage((event) => {
    const message = event && event.message !== undefined ? event.message : event;
    if (message && message.type === 'changed') scheduleReload();
    else askJotDrop.onMessage(message);
  });
  load();
}

start();
