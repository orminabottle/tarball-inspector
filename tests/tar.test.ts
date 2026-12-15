import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findDuplicates, normalizePath, parseTar } from '../src/tar.ts';
import { humanSize, renderDuplicates, summarize } from '../src/render.ts';

function header(name: string, size: number): Buffer {
  const block = Buffer.alloc(512, 0);
  block.write(name, 0, 100, 'utf8');
  block.write('0000644 ', 100, 8, 'utf8');
  block.write('0000000 ', 108, 8, 'utf8');
  block.write('0000000 ', 116, 8, 'utf8');
  block.write(size.toString(8).padStart(11, '0') + ' ', 124, 12, 'utf8');
  block.write('00000000000 ', 136, 12, 'utf8');
  block.write('        ', 148, 8, 'utf8');
  block.write('0', 156, 1, 'utf8');
  block.write('ustar ', 257, 6, 'utf8');
  return block;
}

function archive(items: { name: string; body: string }[]): Buffer {
  const parts: Buffer[] = [];
  for (const item of items) {
    const body = Buffer.from(item.body, 'utf8');
    parts.push(header(item.name, body.length));
    parts.push(body);
    const pad = (512 - (body.length % 512)) % 512;
    if (pad > 0) {
      parts.push(Buffer.alloc(pad, 0));
    }
  }
  parts.push(Buffer.alloc(1024, 0));
  return Buffer.concat(parts);
}

test('parses entry paths, modes, and sizes', () => {
  const entries = parseTar(
    archive([
      { name: 'bin/run.sh', body: 'echo hi\n' },
      { name: 'README', body: 'notes\n' },
    ]),
  );
  assert.equal(entries.length, 2);
  assert.equal(entries[0].path, 'bin/run.sh');
  assert.equal(entries[0].mode, '0644');
  assert.equal(entries[1].size, 6);
  assert.equal(entries[0].type, 'file');
});

test('strips leading dot and slash prefixes', () => {
  assert.equal(normalizePath('./lib/x.sh'), 'lib/x.sh');
  assert.equal(normalizePath('/etc/profile'), 'etc/profile');
  assert.equal(normalizePath('bin/run.sh'), 'bin/run.sh');
});

test('groups repeated paths in sorted order', () => {
  const entries = parseTar(
    archive([
      { name: 'bin/run.sh', body: 'a' },
      { name: 'bin/run.sh', body: 'bb' },
      { name: 'bin/other.sh', body: 'c' },
    ]),
  );
  const groups = findDuplicates(entries);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].path, 'bin/run.sh');
  assert.deepEqual(groups[0].sizes, [1, 2]);
});

test('reports totals for regular files', () => {
  const entries = parseTar(archive([{ name: 'a', body: 'abc' }]));
  assert.equal(summarize(entries), '1 entries, 1 files, 3 B uncompressed');
});

test('formats sizes and empty duplicate reports', () => {
  assert.equal(humanSize(512), '512 B');
  assert.equal(humanSize(2048), '2.0 KiB');
  assert.equal(renderDuplicates([]), 'no duplicate paths');
});
