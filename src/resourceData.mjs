// The resource file API returns a Buffer on desktop, but the value crossing a
// mobile/web plugin bridge can instead be a typed array, Blob, or base64 text.
function responseShape(value) {
	if (value === null || value === undefined) return String(value);
	if (typeof value === 'string') return `string(${value.length})`;
	if (typeof value !== 'object') return typeof value;
	const keys = [];
	for (const key in value) {
		keys.push(key);
		if (keys.length === 6) break;
	}
	return `${Object.prototype.toString.call(value)} keys=${keys.join(',')}`;
}

export async function resourceBytesFromResponse(response) {
	const body = response?.body === undefined ? response : response.body;
	if (body instanceof Uint8Array) return body;
	if (ArrayBuffer.isView(body)) return new Uint8Array(body.buffer, body.byteOffset, body.byteLength);
	if (body instanceof ArrayBuffer) return new Uint8Array(body);
	if (typeof Blob !== 'undefined' && body instanceof Blob) return new Uint8Array(await body.arrayBuffer());
	if (body && typeof body.arrayBuffer === 'function') return new Uint8Array(await body.arrayBuffer());
	if (body?.data !== undefined) return resourceBytesFromResponse(body.data);
	if (body?.buffer instanceof ArrayBuffer) return new Uint8Array(body.buffer, body.byteOffset || 0, body.byteLength || body.buffer.byteLength);
	if (Array.isArray(body) || (body && typeof body === 'object' && Object.prototype.hasOwnProperty.call(body, '0'))) {
		let length = Array.isArray(body) ? body.length : 0;
		if (!Array.isArray(body)) while (Object.prototype.hasOwnProperty.call(body, length)) length++;
		if (!length) throw new Error('No image data');
		const bytes = new Uint8Array(length);
		for (let i = 0; i < length; i++) {
			if (!Number.isInteger(body[i]) || body[i] < 0 || body[i] > 255) throw new Error('Invalid image bytes');
			bytes[i] = body[i];
		}
		return bytes;
	}
	if (typeof body === 'string') {
		const encoded = body.startsWith('data:') ? body.slice(body.indexOf(',') + 1) : body;
		if (encoded && /^(?:[A-Za-z0-9+/_-]{4})*(?:[A-Za-z0-9+/_-]{2}==|[A-Za-z0-9+/_-]{3}=|[A-Za-z0-9+/_-]{2,3})?$/.test(encoded)) {
			return Uint8Array.from(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0));
		}
	}
	throw new Error(`No image data (response ${responseShape(response)}; body ${responseShape(body)})`);
}
