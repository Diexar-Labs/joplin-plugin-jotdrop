import joplin from 'api';
import { MenuItemLocation, ModelType, SettingItemType, ToolbarButtonLocation } from 'api/types';
import { ANDROID_APP, cloudStatus, credentials, openCloud, phoneCard, registerCloudSettings, startCloud } from './cloudInbox';
import { endLink, hasListLink, makeLink, setupShareLinks, shareInfo } from './shareLinks';
import { isDrawingName } from './cloud-shared/drawing.mjs';
import { drawerLabel, isPaperDrawer, validExpires, warnReminder } from './cloud-shared/paper.mjs';
import { tickEdit } from './cloud-shared/format.mjs';
import { boardRank } from './board/order.js';
import { isAdvancedSearch } from './board/search.js';
import { fileChip, fileKind, resourceLinks, soundLinks } from './fileChips.mjs';
import { resourceBytesFromResponse } from './resourceData.mjs';
import { createCoverCache } from './coverCache.mjs';
import { aiFileKinds, registerAiSettings, setupAsk } from './ai';
import { setupListEditor } from './listEditor';

// JotDrop for Joplin. One special note is the board: when it is open, the JotDrop editor view
// shows every other note as a Keep-style card. Colour, pin, archive and the card's place live in
// the note's user_data (synced by Joplin, never written into the note text), and so does a paper's expiry date.
// The Paper drawer and its small drawers are tags: "paper drawer" and "paper drawer/work".

const PLUGIN_ID = 'net.jotdrop.joplin';
const VIEW_ID = 'jotdropBoard';
const BOARD_FENCE = '```jotdrop-board';
const BOARD_BODY = `This note is your JotDrop board. With the JotDrop plugin it shows all your notes as cards.\n\n${BOARD_FENCE}\nversion: 1\n\`\`\`\n`;
const COLORS = new Set(['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink', 'brown', 'gray']);
const BOARD_FOLDER = 'JotDrop';
// Everything a card needs except the text: the board sorts and filters on this, and fetches the
// text only for the cards it actually shows, so thousands of notes stay light.
const META_FIELDS = ['id', 'parent_id', 'title', 'is_todo', 'todo_completed', 'todo_due', 'user_created_time', 'user_updated_time', 'updated_time', 'user_data'];
const PREVIEW_CHARS = 6000;

const views = new Set<string>();
// Per image resource: where the webview can load it, and whether it is a JotDrop drawing (its lines travel inside the PNG).
const imageCache = new Map<string, { url: string; drawing: boolean; mime: string } | null>();
// Encoded thumbnails only, at most 50 MiB of data URL characters. Joplin keeps the originals.
const coverCache = createCoverCache(50 * 1024 * 1024);
let platform = 'desktop';
// The board note, kept in memory so the editor activation check can answer without a lookup.
let boardId: string | null = null;
// Where the board was when a card was opened, so coming back from the note lands on the same spot.
let boardScroll: { id: string; top: number; y: number; shown: number } | null = null;
let boardPositionAt = 0;
// The search, notebook, tag and archive filters the board had when a card was opened (forum 51337, 20 Nov): they come back with it.
// With a search, also the cards it showed (forum 51337 #46): some matched text that a new board has not read yet.
let boardView: { query: string; folderId: string; tag: string; paper: string; archive: boolean; found?: string[] } | null = null;
// What is in "Take a note" and not saved yet: opening another note throws the board away, so it waits here. It is gone when Joplin closes.
let boardDraft: any = null;
let freshOpenRevision = 0;
const cleanView = (view: any) => view && typeof view === 'object'
	? { query: String(view.query || ''), folderId: String(view.folderId || ''), tag: String(view.tag || ''), paper: String(view.paper || ''), archive: view.archive === true,
		...(Array.isArray(view.found) ? { found: view.found.filter((id: unknown) => typeof id === 'string').slice(0, 20000) } : {}) }
	: null;

const isBoardBody = (body: string | undefined) => !!body && body.includes(BOARD_FENCE);
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function allPages(path: string[], query: Record<string, unknown> = {}): Promise<any[]> {
	const out: any[] = [];
	for (let page = 1; ; page++) {
		const result = await joplin.data.get(path, { ...query, page, limit: 100 });
		if (Array.isArray(result)) return result;
		out.push(...result.items);
		if (!result.has_more) return out;
	}
}

function readUserData(raw: string | undefined): Record<string, unknown> {
	if (!raw) return {};
	try {
		const mine = JSON.parse(raw)[PLUGIN_ID] || {};
		const values: Record<string, unknown> = {};
		for (const [key, entry] of Object.entries<any>(mine)) if (entry && !entry.d) values[key] = entry.v;
		return values;
	} catch {
		return {};
	}
}

// When the board's rank was written: an edit after it lifts the card again (setting editedToTop).
function rankTime(raw: string | undefined): number {
	try {
		const entry = JSON.parse(raw || '{}')[PLUGIN_ID]?.rank;
		return entry && !entry.d ? Number(entry.t) || 0 : 0;
	} catch {
		return 0;
	}
}

// With editedToTop on, a change the board makes (a tick, a reminder) keeps the note's edit time, so the card stays put.
async function keepEditTime(id: string): Promise<Record<string, number>> {
	if (!await joplin.settings.value('editedToTop')) return {};
	const note = await joplin.data.get(['notes', id], { fields: ['user_updated_time'] });
	return { user_updated_time: note.user_updated_time };
}

function fileUrl(path: string) {
	return path.startsWith('/') ? `file://${encodeURI(path)}` : `file:///${encodeURI(path.replace(/\\/g, '/'))}`;
}

async function firstImage(body: string): Promise<{ id: string; url: string; drawing: boolean; mime: string } | null> {
	const ids = [...body.matchAll(/!\[[^\]]*\]\(:\/([0-9a-fA-F]{32})[^)]*\)|<img\b[^>]*\bsrc=["']:\/([0-9a-fA-F]{32})/g)].map((m) => m[1] || m[2]);
	for (const id of ids) {
		if (!imageCache.has(id)) {
			try {
				const resource = await joplin.data.get(['resources', id], { fields: ['id', 'mime', 'title'] });
				imageCache.set(id, resource && String(resource.mime).startsWith('image/')
					? { url: fileUrl(await joplin.data.resourcePath(id)),
						drawing: isDrawingName(String(resource.title || '')), mime: String(resource.mime) }
					: null);
			} catch {
				imageCache.set(id, null);
			}
		}
		const image = imageCache.get(id);
		if (image) return { id, ...image };
	}
	return null;
}

// The first sound in a note plays on the card; its link is not shown as text as well.
async function firstAudio(body: string) {
	for (const { link, id } of soundLinks(body)) {
		try {
			const resource = await joplin.data.get(['resources', id], { fields: ['mime'] });
			if (String(resource?.mime).startsWith('audio/')) return { link, url: fileUrl(await joplin.data.resourcePath(id)) };
		} catch {
			// A link to a resource that is gone: no player.
		}
	}
	return null;
}

function toMeta(note: any, tags: string[], editedToTop: boolean) {
	const meta = readUserData(note.user_data);
	return {
		id: note.id,
		folderId: note.parent_id,
		title: note.title || '',
		isTodo: !!note.is_todo,
		done: !!note.todo_completed,
		madeTodo: meta.madeTodo === true,
		due: note.todo_due || 0,
		updated: note.updated_time,
		rank: boardRank({ created: note.user_created_time, edited: note.user_updated_time, rank: meta.rank, rankAt: rankTime(note.user_data) }, editedToTop),
		pinned: meta.pinned === true,
		archived: meta.archived === true,
		color: COLORS.has(String(meta.color)) ? String(meta.color) : 'default',
		expires: validExpires(meta.expires),
		listLink: hasListLink(note.id),
		tags,
	};
}

// A note with tasks reaches the board whole, so every task shows and ticks there (Eric, 7 nov).
function keepTasks(body: string): string {
	return /^\s*[-*+] \[[ xX]\] /m.test(body) ? body : body.slice(0, PREVIEW_CHARS);
}

// Per resource: its chip, or null for a photo. Not kept: a link to a note, and a file without its size yet
// (still coming by sync), so it gets its chip and size once it is here.
const chipCache = new Map<string, any>();

// Attached files, including audio for Joplin Web, as chips with name and size. Native boards keep their audio player.
async function attachedFiles(body: string) {
	const files: any[] = [];
	const links: string[] = [];
	const audioLinks: string[] = [];
	for (const { link, id, text } of resourceLinks(body)) {
		let chip = chipCache.get(id);
		if (chip === undefined) {
			try {
				const resource = await joplin.data.get(['resources', id], { fields: ['id', 'title', 'mime', 'file_extension', 'size'] });
				chip = resource ? fileChip(resource, text, true) : undefined;
				if (chip === null || chip?.size) chipCache.set(id, chip);
			} catch {
				// A link to a note, or a resource that is gone: no chip.
			}
		}
		if (!chip) continue;
		(chip.audio ? audioLinks : links).push(link);
		if (!files.some((file) => file.id === chip.id)) files.push(chip);
	}
	return { files, links, audioLinks };
}

async function preview(id: string) {
	const note = await joplin.data.get(['notes', id], { fields: ['id', 'body', 'updated_time'] });
	const body: string = note.body || '';
	const audio = await firstAudio(body);
	const { files, links, audioLinks } = await attachedFiles(body);
	let shown = audio ? body.replace(audio.link, '') : body;
	for (const link of links) shown = shown.replace(link, '');
	// askFiles: the kinds of file Ask JotDrop's card menu can send (a recording, a photo, a PDF).
	return { id, updated: note.updated_time, body: keepTasks(shown), image: await firstImage(body), audio: audio?.url || null, audioLinks, files, askFiles: await aiFileKinds(body) };
}

async function tagMap(): Promise<Map<string, string[]>> {
	const map = new Map<string, string[]>();
	for (const tag of await allPages(['tags'], { fields: ['id', 'title'] })) {
		for (const note of await allPages(['tags', tag.id, 'notes'], { fields: ['id'] })) {
			if (!map.has(note.id)) map.set(note.id, []);
			map.get(note.id)!.push(tag.title);
		}
	}
	return map;
}

function notebookSettingOptions(folders: any[]): Record<string, string> {
	const byId = new Map(folders.map((folder) => [folder.id, folder]));
	const path = (folder: any) => {
		const names = [String(folder.title)];
		const seen = new Set([folder.id]);
		let parent = folder.parent_id;
		while (parent && byId.has(parent) && !seen.has(parent)) {
			seen.add(parent);
			const ancestor = byId.get(parent);
			names.unshift(String(ancestor.title));
			parent = ancestor.parent_id;
		}
		return names.join(' › ');
	};
	return Object.fromEntries([['', '(All notes)'], ...folders.map((folder) => [folder.id, path(folder)]).sort((a, b) => a[1].localeCompare(b[1]))]);
}

function tagSettingOptions(tags: any[]): Record<string, string> {
	return Object.fromEntries([['', '(No tag)'], ...tags.map((tag) => [tag.id, String(tag.title)]).sort((a, b) => a[1].localeCompare(b[1]))]);
}

async function cardFor(id: string) {
	const tags = (await allPages(['notes', id, 'tags'], { fields: ['title'] })).map((tag) => tag.title);
	const [note, shown] = await Promise.all([joplin.data.get(['notes', id], { fields: META_FIELDS }), preview(id)]);
	return { ...toMeta(note, tags, !!await joplin.settings.value('editedToTop')), preview: shown };
}

async function loadBoard() {
	const boardId = await findBoardNoteId();
	const [notes, folders, tags, allTags, initialNotebookSetting, initialTagSetting] = await Promise.all([
		allPages(['notes'], { fields: META_FIELDS }),
		allPages(['folders'], { fields: ['id', 'title', 'parent_id'] }),
		tagMap(),
		allPages(['tags'], { fields: ['id', 'title'] }),
		joplin.settings.value('initialNotebookId'),
		joplin.settings.value('initialTagId'),
	]);
	const selectedNotebookId = String(initialNotebookSetting || '');
	const selectedTagId = String(initialTagSetting || '');
	const initialNotebookId = folders.some((folder) => folder.id === selectedNotebookId) ? selectedNotebookId : '';
	const initialTag = String(allTags.find((tag) => tag.id === selectedTagId)?.title || '');
	if (selectedNotebookId && !initialNotebookId) await joplin.settings.setValue('initialNotebookId', '');
	if (selectedTagId && !initialTag) await joplin.settings.setValue('initialTagId', '');
	const editedToTop = !!await joplin.settings.value('editedToTop');
	// Small drawers show up before they hold a paper, so a new one can be filled.
	const drawers = allTags.map((tag) => String(tag.title)).filter((title) => isPaperDrawer(title) && title.includes('/'));
	const cards = notes
		.filter((note) => note.id !== boardId && readUserData(note.user_data).board !== true)
		.map((note) => toMeta(note, tags.get(note.id) || [], editedToTop));
	return { cards, scroll: boardScroll, view: boardView, freshOpenRevision, initialNotebookId, initialTag, folders, drawers, paperTipClosed: !!await joplin.settings.value('paperTipClosed'), showCardDetails: !!await joplin.settings.value('showCardDetails'), showCardImages: !!await joplin.settings.value('showCardImages'), straightCards: !!await joplin.settings.value('straightCards'), platform, boardFolder: await boardFolderId(), locale: String(await joplin.settings.globalValue('locale') || 'en'), cloud: platform === 'desktop' ? await cloudStatus() : null, phoneCard: platform === 'desktop' && await phoneCard() };
}

// Joplin's own full-text index, so a search also finds text in cards the board has not fetched.
async function searchNotes(text: string) {
	// Joplin's search language (title:, tag:, iscompleted:, "a phrase", -word) goes to Joplin as typed.
	if (isAdvancedSearch(text)) return (await allPages(['search'], { query: String(text).trim(), type: 'note', fields: ['id'] })).map((note) => note.id);
	const words = String(text).replace(/[":*()\-]/g, ' ').split(/\s+/).filter(Boolean);
	if (!words.length) return [];
	const found = await allPages(['search'], { query: words.map((word) => `${word}*`).join(' '), type: 'note', fields: ['id'] });
	return found.map((note) => note.id);
}

// Joplin raises its alarm only for a to-do, so a reminder on a plain note turns it into one.
// A flag remembers that, and removing the reminder makes it a plain note again.
async function setReminder(id: string, due: number) {
	const note = await joplin.data.get(['notes', id], { fields: ['is_todo', 'user_data'] });
	const keep = await keepEditTime(id);
	if (due > 0) {
		if (!note.is_todo) await joplin.data.userDataSet(ModelType.Note, id, 'madeTodo', true);
		await joplin.data.put(['notes', id], null, { is_todo: 1, todo_due: due, todo_completed: 0, ...keep });
	} else if (readUserData(note.user_data).madeTodo === true) {
		await joplin.data.userDataDelete(ModelType.Note, id, 'madeTodo');
		await joplin.data.put(['notes', id], null, { is_todo: 0, todo_due: 0, todo_completed: 0, ...keep });
	} else {
		await joplin.data.put(['notes', id], null, { todo_due: 0, ...keep });
	}
	return cardFor(id);
}

async function tagId(title: string) {
	const found = (await allPages(['tags'], { fields: ['id', 'title'] })).find((tag) => tag.title === title);
	return found ? found.id : (await joplin.data.post(['tags'], null, { title })).id;
}

// A small drawer is the tag "paper drawer/<name>"; Joplin keeps tags in lower case.
async function newDrawer(name: string) {
	const clean = String(name || '').replace(/\//g, ' ').trim();
	if (!clean) throw new Error('name');
	const title = drawerLabel(clean).toLowerCase();
	await tagId(title);
	return title;
}

// One drawer per paper: the chosen drawer replaces any other. A warning before the expiry date becomes the reminder,
// the same rule as JotDrop's app, website and Obsidian (cloud-shared/paper.mjs). No drawer takes the paper out.
async function setPaper(id: string, drawer: string, expires: string, warn: string) {
	const want = isPaperDrawer(drawer) ? String(drawer).trim().toLowerCase() : '';
	const day = want ? validExpires(expires) : '';
	if (day) await joplin.data.userDataSet(ModelType.Note, id, 'expires', day);
	else await joplin.data.userDataDelete(ModelType.Note, id, 'expires');
	const current = await allPages(['notes', id, 'tags'], { fields: ['id', 'title'] });
	for (const tag of current) if (isPaperDrawer(tag.title) && tag.title !== want) await joplin.data.delete(['tags', tag.id, 'notes', id]);
	if (want && !current.some((tag) => tag.title === want)) await joplin.data.post(['tags', await tagId(want), 'notes'], null, { id });
	const reminder = day ? warnReminder(day, warn) : null;
	return reminder ? setReminder(id, new Date(reminder).getTime()) : cardFor(id);
}

// The API has no compare-and-swap, so the body is read again right before the write and the
// checklist line must still be a checklist line (same rule as the website's toggleTask).
async function toggleTask(id: string, line: number, checked: boolean, expectedUpdated: number) {
	const note = await joplin.data.get(['notes', id], { fields: ['id', 'body', 'updated_time', 'deleted_time'] });
	if (!Number.isInteger(line) || line < 0 || Number(note.updated_time) !== expectedUpdated || note.deleted_time) throw new Error('changed');
	const body = String(note.body || '');
	const lines = body.split('\n');
	if (!/^\s*[-*+] \[[ xX]\] /.test(lines[line] || '') || /^\s*[-*+] \[[xX]\] /.test(lines[line]) === checked) throw new Error('changed');
	// The shared core ticks the task and, with "Move checked items to the bottom", moves it in the note (JotDrop design
	// kaarten-en-lijsten, part 6). A line only the board reads as a task is just ticked, as before.
	const edit = tickEdit(body, line, !!await joplin.settings.value('moveChecked'));
	if (!edit) lines[line] = lines[line].replace(/^(\s*[-*+] \[)[ xX](\] )/, `$1${checked ? 'x' : ' '}$2`);
	const next = edit ? body.slice(0, edit.from) + edit.insert + body.slice(edit.to) : lines.join('\n');
	await joplin.data.put(['notes', id], null, { body: next, ...await keepEditTime(id) });
	// The line the task is on now: the board's stroke follows it.
	return { card: await cardFor(id), line: edit ? edit.line : line };
}

// Guests' ticks from a live list link: written only when the note has not changed since it was read, and the card stays put.
async function writeListNote(id: string, body: string, updatedTime: number) {
	const note = await joplin.data.get(['notes', id], { fields: ['updated_time', 'deleted_time'] });
	if (Number(note.updated_time) !== updatedTime || note.deleted_time) return false;
	await joplin.data.put(['notes', id], null, { body, ...await keepEditTime(id) });
	return true;
}

function base64(bytes: Uint8Array) {
	let text = '';
	for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	return btoa(text);
}

async function resourceBytes(id: string): Promise<Uint8Array> {
	return resourceBytesFromResponse(await joplin.data.get(['resources', id, 'file']));
}

// Fallback when the webview may not read the resource file directly (expected on mobile).
async function imageData(id: string, mime?: string) {
	if (!mime || !/^image\/[\w.+-]+$/i.test(mime)) {
		const resource = await joplin.data.get(['resources', id], { fields: ['mime'] });
		mime = String(resource.mime);
	}
	return `data:${mime};base64,${base64(await resourceBytes(id))}`;
}

function cacheCoverThumbnail(id: string, thumbnail: string) {
	if (!/^[a-f0-9]{32}$/i.test(id) || typeof thumbnail !== 'string' || thumbnail.length > 512 * 1024) return false;
	if (!/^data:image\/(?:webp|png|jpeg);base64,[a-z0-9+/=]+$/i.test(thumbnail)) return false;
	return coverCache.set(id, thumbnail);
}

// A drawing (a PNG with its lines inside, the same format as the JotDrop app) becomes a resource; the note gets its
// embed, or an earlier drawing's embed is pointed at the new one. Always a new resource, so the earlier picture stays.
// The resource API takes a file path, and only desktop can write one.
async function drawingResource(name: string, png: string): Promise<string> {
	if (platform !== 'desktop') throw new Error('desktop');
	const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
	const fs = joplin.require('fs-extra');
	const temp = `${await joplin.plugins.dataDir()}/${Date.now()}-${Math.random().toString(36).slice(2)}.png`;
	await fs.writeFile(temp, bytes);
	try {
		return (await joplin.data.post(['resources'], null, { title: name }, [{ path: temp }])).id;
	} finally {
		await fs.remove(temp);
	}
}

async function saveDrawing(message: any) {
	const name = String(message.name || 'drawing.png');
	const id = await drawingResource(name, String(message.png));
	const embed = `![${name}](:/${id})`;
	if (message.noteId) {
		const note = await joplin.data.get(['notes', message.noteId], { fields: ['id', 'body'] });
		const body: string = String(note.body || '');
		// The earlier drawing's embed becomes the new one's (name and id); any other link to it follows the id.
		const replaced = message.replaces && body.includes(`:/${message.replaces}`)
			? body.replace(new RegExp(`!\\[[^\\]]*\\]\\(:/${message.replaces}[^)]*\\)`, 'g'), embed).split(`:/${message.replaces}`).join(`:/${id}`)
			: `${body.replace(/\s+$/, '')}\n\n${embed}\n`;
		await joplin.data.put(['notes', message.noteId], null, { body: replaced });
		return cardFor(message.noteId);
	}
	const note = await joplin.data.post(['notes'], null, { title: String(message.title || ''), body: `${embed}\n`, parent_id: message.folderId || await boardFolderId() });
	return cardFor(note.id);
}

// Files picked for a new note. The board gets a number for each, not the place on the disk.
const picked = new Map<string, string>();
async function pickFiles() {
	if (platform !== 'desktop') throw new Error('desktop');
	const paths = await joplin.views.dialogs.showOpenDialog({ properties: ['openFile', 'multiSelections'] }) || [];
	const fs = joplin.require('fs-extra');
	return Promise.all(paths.map(async (path) => {
		const id = `${picked.size + 1}`;
		picked.set(id, path);
		return { id, name: path.split(/[\\/]/).pop(), size: (await fs.stat(path)).size };
	}));
}

// What can be chosen for a note that is not there yet: the same messages as for a card.
const DRAFT_CHANGES = new Set(['setColor', 'setPinned', 'setReminder', 'setPaper', 'setTags']);

// The files come first: when one cannot be read there is no note, and the board keeps everything in its box.
async function createNote(message: any) {
	const links: string[] = [];
	const made: string[] = [];
	const files: any[] = Array.isArray(message.files) ? message.files : [];
	const text = String(message.body || '');
	// Only files: the note is called after the first one, as in JotDrop's other apps.
	const nameless = files.length && !text.trim() ? (files[0].png ? String(message.drawing || '') : String(files[0].name).replace(/\.[^.]*$/, '')) : '';
	let note: any;
	try {
		for (const file of files) {
			const name = String(file.name);
			const path = picked.get(String(file.id));
			if (!file.png && !path) throw new Error('file');
			const id = file.png ? await drawingResource(name, String(file.png)) : (await joplin.data.post(['resources'], null, { title: name }, [{ path: String(path) }])).id;
			made.push(id);
			// A bracket would end the link's text; the resource keeps the real name.
			links.push(`${fileKind(name) === 'image' ? '!' : ''}[${name.replace(/\[/g, '(').replace(/\]/g, ')')}](:/${id})`);
		}
		note = await joplin.data.post(['notes'], null, {
			title: String(message.title || '').trim() || nameless,
			body: links.length ? `${text.trim() ? `${text.replace(/\s+$/, '')}\n\n` : ''}${links.join('\n')}\n` : text,
			parent_id: message.folderId || await boardFolderId(),
		});
	} catch (error) {
		for (const id of made) await joplin.data.delete(['resources', id]).catch(() => {});
		throw error;
	}
	// The note is there now, also when the board is gone by this time: its text must not come back in the box.
	if (boardDraft && boardDraft.title === message.title && boardDraft.body === message.body) boardDraft = null;
	// What cannot be set is told, not tried again, or the next Close would make a second note.
	let partly = false;
	for (const change of Array.isArray(message.changes) ? message.changes : []) {
		if (!DRAFT_CHANGES.has(change?.type)) continue;
		try {
			await answer({ ...change, id: note.id });
		} catch (error) {
			console.warn('JotDrop:', change.type, error);
			partly = true;
		}
	}
	return { ...await cardFor(note.id), partly };
}

async function setTags(id: string, tags: string[]) {
	for (const tag of tags) await joplin.data.post(['tags', await tagId(tag), 'notes'], null, { id });
	return cardFor(id);
}

async function boardFolderId() {
	const id = await findBoardNoteId();
	if (id) return (await joplin.data.get(['notes', id], { fields: ['parent_id'] })).parent_id;
	return (await allPages(['folders'], { fields: ['id'] }))[0]?.id || '';
}

// Ask JotDrop, on desktop and mobile (Joplin for Android tested on the emulator, 11 Nov 2026).
const answerAi = setupAsk({
	allPages,
	isBoard: (note) => note.id === boardId || readUserData(note.user_data).board === true,
	boardFolderId,
	setReminder,
	setPaper,
	tagId,
	hasListLink,
	notifyBoards,
	resourceBytes,
	colors: COLORS,
	userMeta: readUserData,
});

// Errors travel back as { error } so the webview sees them the same way on desktop and mobile.
async function handleMessage(message: any, view: string) {
	try {
		if (String(message?.type).startsWith('ai')) return await answerAi(message, view);
		return await answer(message);
	} catch (error) {
		console.warn('JotDrop:', message?.type, error);
		return { error: String((error as Error)?.message || error) };
	}
}

async function answer(message: any) {
	switch (message?.type) {
	case 'load': return { ...await loadBoard(), draft: message.draft ? boardDraft : null };
	case 'draft':
		boardDraft = message.draft ? { ...boardDraft, ...message.draft } : null;
		return true;
	case 'previews': return Promise.all(message.ids.map(preview));
	case 'search': return searchNotes(message.text);
	case 'open':
		if (Number.isFinite(message.at)) boardPositionAt = Math.max(boardPositionAt, Number(message.at));
		if (Number.isFinite(message.y)) boardScroll = { id: String(message.id), top: Number(message.top) || 0, y: Number(message.y), shown: Number(message.shown) || 0 };
		boardView = cleanView(message.view);
		await joplin.commands.execute('openNote', message.id);
		return true;
	case 'remember':
		// A board can also be left with Joplin's Back button, without opening a card.
		if (message.revision !== freshOpenRevision || !Number.isFinite(message.at) || message.at < boardPositionAt) return false;
		boardPositionAt = Number(message.at);
		if (Number.isFinite(message.y)) boardScroll = { id: String(message.id || ''), top: Number(message.top) || 0, y: Number(message.y), shown: Number(message.shown) || 0 };
		if (Object.prototype.hasOwnProperty.call(message, 'view')) boardView = cleanView(message.view);
		return true;
	case 'openUrl': await joplin.commands.execute('openItem', message.url); return true;
	// Joplin opens an attached file the way it does from the note: in the computer's own app for that file.
	case 'openFile':
		if (!/^[0-9a-f]{32}$/.test(String(message.id))) throw new Error('id');
		await joplin.commands.execute('openItem', `:/${message.id}`);
		return true;
	case 'toggleTask': return toggleTask(message.id, message.line, !!message.checked, Number(message.expectedUpdated));
	case 'setPinned':
		if (message.pinned) await joplin.data.userDataSet(ModelType.Note, message.id, 'pinned', true);
		else await joplin.data.userDataDelete(ModelType.Note, message.id, 'pinned');
		return cardFor(message.id);
	case 'setArchived':
		if (message.archived) await joplin.data.userDataSet(ModelType.Note, message.id, 'archived', true);
		else await joplin.data.userDataDelete(ModelType.Note, message.id, 'archived');
		return cardFor(message.id);
	case 'setRanks':
		for (const { id, rank } of message.ranks) await joplin.data.userDataSet(ModelType.Note, id, 'rank', Number(rank));
		return true;
	case 'setReminder': return setReminder(message.id, Number(message.due) || 0);
	// The box of a to-do on its card: Joplin's own done time, and the card keeps its place (the edit time stays).
	case 'toggleTodo': {
		const note = await joplin.data.get(['notes', message.id], { fields: ['is_todo'] });
		if (!note.is_todo) throw new Error('This note is not a to-do any more.');
		await joplin.data.put(['notes', message.id], null, { todo_completed: message.done ? Date.now() : 0, ...await keepEditTime(message.id) });
		return cardFor(message.id);
	}
	case 'setColor':
		if (COLORS.has(message.color)) await joplin.data.userDataSet(ModelType.Note, message.id, 'color', message.color);
		else await joplin.data.userDataDelete(ModelType.Note, message.id, 'color');
		return cardFor(message.id);
	case 'create': return createNote(message);
	case 'pickFiles': return pickFiles();
	case 'setTags': return setTags(message.id, (message.tags || []).map((tag: unknown) => String(tag).trim().toLowerCase()).filter(Boolean));
	case 'imageData': return imageData(message.id, message.mime);
	case 'coverData': return coverCache.get(message.id, () => imageData(message.id, message.mime));
	case 'cacheCoverThumbnail': return cacheCoverThumbnail(message.id, message.thumbnail);
	case 'drawingData': return base64(await resourceBytes(message.id));
	case 'saveDrawing': return saveDrawing(message);
	case 'cloud': return openCloud(notifyBoards);
	case 'setPaper': return setPaper(message.id, String(message.drawer || ''), String(message.expires || ''), String(message.warn || ''));
	case 'newDrawer': return newDrawer(message.name);
	case 'closePaperTip': await joplin.settings.setValue('paperTipClosed', true); return true;
	case 'androidApp': await joplin.commands.execute('openItem', ANDROID_APP); return true;
	case 'closePhoneCard': await joplin.settings.setValue('phoneCardClosed', true); return true;
	case 'shareInfo': return platform === 'desktop' ? shareInfo(String(message.id)) : { connected: false };
	case 'makeLink': return makeLink(String(message.id), message.kind === 'list' ? 'list' : 'copy', [1, 7, 30, 0].includes(Number(message.days)) ? Number(message.days) : 7);
	case 'endLink': return endLink(String(message.linkId), message.kind === 'list' ? 'list' : 'copy');
	case 'copy': await joplin.clipboard.writeText(String(message.text || '')); return true;
	}
	return null;
}

async function notifyBoards() {
	for (const view of views) {
		try {
			if (await joplin.views.editors.isVisible(view)) joplin.views.editors.postMessage(view, { type: 'changed' });
		} catch {
			// A closed window's view: nothing to tell.
		}
	}
}

// Joplin's change feed: edits in the editor, other windows and sync all show up here.
let cursor: string | null = null;
async function pollChanges() {
	if (!views.size) return;
	if (cursor === null) {
		cursor = String((await joplin.data.get(['events'])).cursor);
		return;
	}
	let changed = false;
	for (;;) {
		const result = await joplin.data.get(['events'], { cursor });
		cursor = String(result.cursor);
		if (result.items.length) changed = true;
		if (!result.has_more) break;
	}
	if (changed) await notifyBoards();
}

function isMissingNoteError(error: unknown): boolean {
	const apiError = (error && typeof error === 'object' ? error : {}) as { httpCode?: number; message?: string };
	const message = typeof error === 'string' ? error : String(apiError.message || '');
	return apiError.httpCode === 404 || /^(Error: )?Not Found\b/.test(message);
}

async function findBoardNoteId(): Promise<string | null> {
	const stored = String(await joplin.settings.value('boardNoteId') || '');
	const cached = stored || boardId || '';
	let cachedUnverified = false;
	if (cached) {
		try {
			const note = await joplin.data.get(['notes', cached], { fields: ['id', 'body', 'deleted_time'] });
			if (note && !note.deleted_time) {
				if (isBoardBody(note.body)) {
					boardId = note.id;
					if (stored !== note.id) await joplin.settings.setValue('boardNoteId', note.id);
					return note.id;
				}
				if (!note.body) cachedUnverified = true;
			}
		} catch (error) {
			// A missing note may have been permanently deleted; other failures may be temporary.
			cachedUnverified = !isMissingNoteError(error);
		}
	}
	// A board that came in through sync, or a setting that was lost.
	const found = (await allPages(['search'], { query: '"jotdrop-board"', type: 'note', fields: ['id', 'body'] })).find((note) => isBoardBody(note.body));
	if (!found && cachedUnverified) { boardId = cached; return cached; }
	boardId = found ? found.id : null;
	await joplin.settings.setValue('boardNoteId', boardId || '');
	return boardId;
}

// The board and quick notes get a notebook of their own instead of whichever one happens to be selected.
async function boardFolderForNewBoard() {
	const folders = await allPages(['folders'], { fields: ['id', 'title', 'parent_id'] });
	const mine = folders.find((folder) => folder.title === BOARD_FOLDER && !folder.parent_id);
	return mine ? mine.id : (await joplin.data.post(['folders'], null, { title: BOARD_FOLDER })).id;
}

async function openBoard(create: boolean) {
	// Opened on purpose (the puzzle button, the toolbar, startup): a fresh board. Only the way back from a note keeps its filters.
	boardView = null;
	boardScroll = null;
	boardPositionAt = 0;
	let id = await findBoardNoteId();
	if (!id) {
		if (!create) return;
		const note = await joplin.data.post(['notes'], null, { title: 'JotDrop', body: BOARD_BODY, parent_id: await boardFolderForNewBoard() });
		id = note.id as string;
		await joplin.data.userDataSet(ModelType.Note, id, 'board', true);
		await joplin.settings.setValue('boardNoteId', id);
		boardId = id;
	}
	freshOpenRevision++;
	await joplin.commands.execute('openNote', id);
	await delay(400);
	await joplin.commands.execute('showEditorPlugin');
	await notifyBoards();
}

joplin.plugins.register({
	onStart: async () => {
		platform = (await joplin.versionInfo()).platform;

		await joplin.settings.registerSection('jotdrop', { label: 'JotDrop', iconName: 'fas fa-th-large' });
		let settingFolders: any[] = [];
		let settingTags: any[] = [];
		try {
			[settingFolders, settingTags] = await Promise.all([
				allPages(['folders'], { fields: ['id', 'title', 'parent_id'] }),
				allPages(['tags'], { fields: ['id', 'title'] }),
			]);
		} catch (error) {
			console.warn('JotDrop: could not load notebook and tag setting lists', error);
		}
		await joplin.settings.registerSettings({
			boardNoteId: { value: '', type: SettingItemType.String, section: 'jotdrop', public: false, label: 'Board note' },
			openAtStartup: { value: platform === 'desktop', type: SettingItemType.Bool, section: 'jotdrop', public: true, label: 'Open the JotDrop board when Joplin starts', description: 'On Android this is off by default, since opening the board at start could land on top of a note you had just opened.' },
			initialNotebookId: { value: '', type: SettingItemType.String, section: 'jotdrop', public: true, isEnum: true, options: notebookSettingOptions(settingFolders), label: 'Notebook when opening the board', description: 'Applies to a fresh opening. Going back from a note keeps your filters. Restart Joplin to list newly added notebooks.' },
			initialTagId: { value: '', type: SettingItemType.String, section: 'jotdrop', public: true, isEnum: true, options: tagSettingOptions(settingTags), label: 'Tag when opening the board', description: 'Applies to a fresh opening and can be combined with the notebook. Restart Joplin to list newly added tags.' },
			...(platform === 'mobile' ? {
				showMobilePanel: { value: true, type: SettingItemType.Bool, section: 'jotdrop', public: true, label: 'Show the JotDrop plugin panel', description: 'Shows the board launcher behind the puzzle button on mobile. Restart Joplin after changing this setting.' },
			} : {}),
			showCardDetails: { value: true, type: SettingItemType.Bool, section: 'jotdrop', public: true, label: 'Show URLs, tags and attachments at the bottom of cards', description: 'When off, hides URL, tag and file chips. File chips however will stay visible when the body preview is 5 lines or less' },
			showCardImages: { value: true, type: SettingItemType.Bool, section: 'jotdrop', public: true, label: 'Show images on cards', description: 'Shows image covers on the board.' },
			straightCards: { value: false, type: SettingItemType.Bool, section: 'jotdrop', public: true, label: 'Straight cards', description: 'No tilt, no folded corner and no tape on the cards. A pinned card keeps its pushpin.' },
			editedToTop: { value: false, type: SettingItemType.Bool, section: 'jotdrop', public: true, label: 'Move a note to the top of the board when you edit it', description: 'Ticking a checkbox or setting a reminder on the board leaves the card where it is. Pinned notes stay pinned.' },
			moveChecked: { value: false, type: SettingItemType.Bool, section: 'jotdrop', public: true, label: 'Move checked items to the bottom', description: 'When you tick a task on the board, it moves below the open tasks in its list. Unticking moves it back up. This changes the order of the lines in the note. The checklist tools in the Markdown editor do the same and show the checked items under a header you can fold.' },
			listTools: { value: true, type: SettingItemType.Bool, section: 'jotdrop', public: true, label: 'Checklist tools in the Markdown editor', description: 'Adds a handle to drag a task and a cross to delete it. Alt+Up and Alt+Down move the item with the cursor. Ticking a task also ticks the tasks under it.' },
			paperTipClosed: { value: false, type: SettingItemType.Bool, section: 'jotdrop', public: false, label: 'Paper drawer tip closed' },
			foldedNotes: { value: [], type: SettingItemType.Array, section: 'jotdrop', public: false, label: 'Notes with folded checked items' },
		});
		try {
			boardId = String(await joplin.settings.value('boardNoteId') || '') || null;
		} catch (error) {
			console.warn('JotDrop: could not read the board note setting', error);
			boardId = null;
		}

		await setupListEditor();

		await joplin.views.editors.register(VIEW_ID, {
			onSetup: async (view) => {
				views.add(view);
				await joplin.views.editors.setHtml(view, '<div id="jotdrop-root"></div>');
				await joplin.views.editors.addScript(view, './board.css');
				await joplin.views.editors.addScript(view, './board.js');
				await joplin.views.editors.onMessage(view, (message: any) => handleMessage(message, view));
				await joplin.views.editors.onUpdate(view, async () => notifyBoards());
			},
			onActivationCheck: async ({ noteId }) => {
				// Joplin for Android shows the note's plain text until this answers, so the board answers from memory.
				if (boardId && noteId === boardId) return true;
				if (!noteId) return false;
				let body: string | undefined;
				try {
					body = (await joplin.data.get(['notes', noteId], { fields: ['body'] })).body;
				} catch { /* Try the workspace copy below. */ }
				if (!body) {
					// The workspace may have the body while the data API fails or returns an empty one.
					try {
						const selected = await joplin.workspace.selectedNote();
						if (selected?.id === noteId) body = selected.body;
					} catch { /* Neither note source is available. */ }
				}
				if (!isBoardBody(body)) return false;
				boardId = noteId;
				return true;
			},
		});

		await joplin.commands.register({
			name: 'jotdropOpenBoard',
			label: 'Open JotDrop board',
			iconName: 'fas fa-th-large',
			execute: async () => openBoard(true),
		});
		await joplin.views.toolbarButtons.create('jotdropOpenBoardButton', 'jotdropOpenBoard', ToolbarButtonLocation.EditorToolbar);

		if (platform === 'desktop') {
			await joplin.views.menuItems.create('jotdropOpenBoardMenu', 'jotdropOpenBoard', MenuItemLocation.View);
		} else if (await joplin.settings.value('showMobilePanel')) {
			// On mobile a panel is reachable from every screen through the header's puzzle button.
			const panel = await joplin.views.panels.create('jotdropLauncher');
			await joplin.views.panels.setHtml(panel, '<div class="jd-launch"><div class="jd-launch-card"><h1>JotDrop</h1><p>All your notes as cards.</p><button id="jd-open" type="button">Open JotDrop board</button></div></div>');
			await joplin.views.panels.addScript(panel, './launcher.css');
			await joplin.views.panels.addScript(panel, './launcher.js');
			await joplin.views.panels.onMessage(panel, async (message: any) => {
				if (message?.type !== 'open') return;
				try { await joplin.commands.execute('dismissPluginPanels'); } catch { /* desktop has no such command */ }
				await openBoard(true);
			});
		}

		await joplin.workspace.onSyncComplete(async () => notifyBoards());
		await joplin.settings.onChange(async (event) => { if (event.keys.some((key) => key === 'editedToTop' || key === 'showCardDetails' || key === 'showCardImages' || key === 'straightCards')) await notifyBoards(); });
		setInterval(() => { pollChanges().catch(() => { cursor = null; }); }, 3000);
		await registerAiSettings();
		if (platform === 'desktop') {
			await registerCloudSettings();
			setupShareLinks(credentials, writeListNote);
			startCloud(boardFolderForNewBoard, notifyBoards);
		}

		if (await joplin.settings.value('openAtStartup')) {
			setTimeout(async () => {
				try {
					// On a phone the user may already be in a note by the time the plugin has loaded.
					if (platform !== 'desktop' && await joplin.workspace.selectedNote()) return;
					await openBoard(false);
				} catch { /* no board yet, or Joplin is still busy */ }
			}, 1500);
		}
	},
});
