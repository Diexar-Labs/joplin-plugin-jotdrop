// A file in the cloud under a name the sync does not take must not stop Joplin from reading the others.
// src/cloudInbox.ts reads the cloud with remoteFiles from src/cloud-shared/sync.mjs, a copy of JotDrop's.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { remoteFiles } from '../src/cloud-shared/sync.mjs';

test('reading the cloud leaves out a file under a name the sync does not take, and goes on', async () => {
  const files = { good: 'notes/Good.md', odd: 'notes/Mail/2026-12-01 Re x.cloud-conflict-y 0123ab.md', part: 'attachments/mail-0123ab-1 a.cloud-recovery-b.pdf' };
  const changes = Object.keys(files).map((id) => ({ id, revision: 1 }));
  let reads = 0;
  const client = {
    listChanges: async (after) => ({ changes: changes.slice(after), cursor: changes.length, hasMore: false }),
    readManifest: async (id) => { reads++; return { revision: 1, deleted: false, manifest: { path: files[id], hash: '00'.repeat(32), size: 0 } }; },
  };
  const index = { cursor: 0, objects: {} };
  for (let round = 0; round < 3; round++) assert.deepEqual((await remoteFiles(client, index)).map((file) => file.path), ['notes/Good.md']);
  // Each file was read once; nothing waits to be read again.
  assert.deepEqual([reads, index.pending], [3, {}]);
});
