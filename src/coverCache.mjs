// Only thumbnails stay in memory. Full resource data is shared while a read is
// in progress, then released once the board has received it.
export function createCoverCache(maxChars, now = Date.now) {
	const thumbnails = new Map();
	const pending = new Map();
	let chars = 0;
	const maxAgeMs = 30 * 60 * 1000;

	return {
		async get(id, load) {
			const cached = thumbnails.get(id);
			if (cached && now() - cached.at < maxAgeMs) {
				thumbnails.delete(id);
				thumbnails.set(id, cached);
				return { url: cached.url, thumbnail: true };
			}
			if (cached) {
				chars -= cached.url.length;
				thumbnails.delete(id);
			}
			let task = pending.get(id);
			if (!task) {
				task = Promise.resolve().then(load);
				pending.set(id, task);
				task.then(() => pending.delete(id), () => pending.delete(id));
			}
			return { url: await task, thumbnail: false };
		},
		set(id, url) {
			if (typeof url !== 'string' || url.length > maxChars) return false;
			const old = thumbnails.get(id);
			if (old) chars -= old.url.length;
			thumbnails.delete(id);
			thumbnails.set(id, { url, at: now() });
			chars += url.length;
			while (chars > maxChars) {
				const oldest = thumbnails.keys().next().value;
				chars -= thumbnails.get(oldest).url.length;
				thumbnails.delete(oldest);
			}
			return true;
		},
	};
}
