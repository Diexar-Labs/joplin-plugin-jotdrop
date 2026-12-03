import test from 'node:test';
import assert from 'node:assert/strict';
import { createCoverCache } from '../src/coverCache.mjs';

test('cover cache keeps only recent thumbnails within its memory limit', async () => {
	const cache = createCoverCache(6);
	assert.equal(cache.set('a', 'aaa'), true);
	assert.equal(cache.set('b', 'bbb'), true);
	assert.equal((await cache.get('a', () => 'miss')).url, 'aaa');
	cache.set('c', 'ccc');
	assert.deepEqual(await cache.get('b', () => 'new'), { url: 'new', thumbnail: false });
	assert.deepEqual(await cache.get('a', () => 'miss'), { url: 'aaa', thumbnail: true });
	assert.equal(cache.set('oversized', '1234567'), false);
	assert.deepEqual(await cache.get('oversized', () => 'miss'), { url: 'miss', thumbnail: false });
});

test('concurrent cover requests share one full attachment read until a thumbnail is stored', async () => {
	const cache = createCoverCache(100);
	let loads = 0;
	const load = async () => { loads++; return 'full attachment'; };
	const [first, second] = await Promise.all([cache.get('image', load), cache.get('image', load)]);
	assert.deepEqual(first, { url: 'full attachment', thumbnail: false });
	assert.deepEqual(second, first);
	assert.equal(loads, 1);
	cache.set('image', 'small thumbnail');
	assert.deepEqual(await cache.get('image', load), { url: 'small thumbnail', thumbnail: true });
	assert.equal(loads, 1);
});

test('a failed cover read can be retried', async () => {
	const cache = createCoverCache(100);
	await assert.rejects(cache.get('image', () => { throw new Error('not downloaded'); }), /not downloaded/);
	assert.deepEqual(await cache.get('image', () => 'available'), { url: 'available', thumbnail: false });
});

test('a cached cover expires so an edited attachment can be read again', async () => {
	let time = 0;
	const cache = createCoverCache(100, () => time);
	cache.set('image', 'old thumbnail');
	time = 31 * 60 * 1000;
	assert.deepEqual(await cache.get('image', () => 'new attachment'), { url: 'new attachment', thumbnail: false });
});
