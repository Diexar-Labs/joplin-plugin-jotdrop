import joplin from 'api';
import { ContentScriptType, ToastType } from 'api/types';

// The plugin's side of the checklists in Joplin's own Markdown editor (src/editor/listEditor.mjs): what is on, and in
// which notes the checked items are folded. That list stays on this device, as in JotDrop's other apps.

const SCRIPT_ID = 'jotdropLists';
const FOLDED_KEPT = 300;

const foldedNotes = async (): Promise<string[]> => (await joplin.settings.value('foldedNotes')) || [];

async function answer(message: any) {
	if (message?.type === 'load') {
		return {
			lists: !!await joplin.settings.value('listTools'),
			moveChecked: !!await joplin.settings.value('moveChecked'),
			boxes: !!await joplin.settings.globalValue('editor.inlineRendering'),
			folded: await foldedNotes(),
		};
	}
	if (message?.type === 'fold') {
		const others = (await foldedNotes()).filter((id) => id !== message.id);
		await joplin.settings.setValue('foldedNotes', message.folded ? [...others, message.id].slice(-FOLDED_KEPT) : others);
	}
	if (message?.type === 'deleted') {
		await joplin.views.dialogs.showToast({ message: `Item and ${message.count} sub-item${message.count === 1 ? '' : 's'} deleted`, type: ToastType.Info });
	}
	return null;
}

export async function setupListEditor() {
	// The script first: Joplin warns about a listener for a script it does not know yet. The script asks again while
	// no one answers.
	await joplin.contentScripts.register(ContentScriptType.CodeMirrorPlugin, SCRIPT_ID, './listEditor.js');
	await joplin.contentScripts.onMessage(SCRIPT_ID, answer);
}
