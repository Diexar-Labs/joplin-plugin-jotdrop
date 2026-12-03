import test from 'node:test';
import assert from 'node:assert/strict';
import { createCoverFilePolicy } from '../src/board/cover-source.js';

test('one failed file path skips file URLs for every later cover in the board view', async () => {
  let probes = 0;
  const policy = createCoverFilePolicy(async () => { probes++; throw new Error('blocked file URL'); });
  const first = policy.route('file:///resources/first.png');
  const second = policy.route('file:///resources/second.png');
  assert.deepEqual(await Promise.all([first, second]), ['fallback', 'fallback']);
  assert.equal(await policy.route('file:///resources/third.png'), 'fallback');
  assert.equal(probes, 1);
});

test('working file paths stay in use, and a later failure switches future covers to fallback', async () => {
  let probes = 0;
  const policy = createCoverFilePolicy(async () => { probes++; });
  assert.equal(await policy.route('data:image/png;base64,AA=='), 'direct');
  assert.equal(await policy.route(null), 'fallback');
  assert.equal(await policy.route('file:///resources/first.png'), 'file');
  assert.equal(await policy.route('file:///resources/second.png'), 'file');
  assert.equal(probes, 1);
  policy.failed('file:///resources/second.png');
  assert.equal(await policy.route('file:///resources/third.png'), 'fallback');
  assert.equal(probes, 1);
});
