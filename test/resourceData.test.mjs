import test from 'node:test';
import assert from 'node:assert/strict';
import { resourceBytesFromResponse } from '../src/resourceData.mjs';

const expected = [0, 127, 128, 255];
const bytes = Uint8Array.from(expected);

test('resource bytes survive desktop and web plugin bridge response shapes', async () => {
	for (const response of [
		bytes,
		{ body: bytes.buffer },
		{ body: new DataView(bytes.buffer) },
		{ body: { type: 'Buffer', data: expected } },
		{ body: { data: expected } },
		{ body: { data: 'AH+A/w==' } },
		{ body: { 0: 0, 1: 127, 2: 128, 3: 255 } },
		{ body: { type: 'Buffer', data: { 0: 0, 1: 127, 2: 128, 3: 255 } } },
		{ body: new Blob([bytes]) },
		{ body: 'AH+A/w==' },
		{ body: 'AH-A_w==' },
		{ body: 'data:image/png;base64,AH+A/w==' },
	]) {
		assert.deepEqual([...await resourceBytesFromResponse(response)], expected);
	}
});

test('resource bytes reject non-image response text', async () => {
	await assert.rejects(resourceBytesFromResponse({ body: '<html>error</html>' }), /No image data \(response \[object Object\] keys=body; body string\(18\)\)/);
});
