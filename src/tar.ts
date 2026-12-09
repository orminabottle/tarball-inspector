import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

export type EntryKind = 'file' | 'dir' | 'link' | 'other';

export interface TarEntry {
  path: string;
  size: number;
  mode: string;
  type: EntryKind;
}

export interface DuplicateGroup {
  path: string;
  count: number;
  sizes: number[];
}

const BLOCK = 512;

function readText(block: Buffer, start: number, length: number): string {
  const slice = block.subarray(start, start + length);
  const end = slice.indexOf(0);
  const body = end === -1 ? slice : slice.subarray(0, end);
  return body.toString('utf8');
}

function readOctal(block: Buffer, start: number, length: number): number {
  const text = readText(block, start, length).trim();
  if (text.length === 0) {
    return 0;
  }
  const value = Number.parseInt(text, 8);
  return Number.isNaN(value) ? 0 : value;
}

function classify(flag: number): EntryKind {
  if (flag === 0x30) {
    return 'file';
  }
  if (flag === 0x35) {
    return 'dir';
  }
  if (flag === 0x31 || flag === 0x32) {
    return 'link';
  }
  return 'other';
}

function modeString(mode: number): string {
  return mode.toString(8).padStart(4, '0').slice(-4);
}

export function normalizePath(raw: string): string {
  let path = raw;
  while (path.startsWith('./')) {
    path = path.slice(2);
  }
  let start = 0;
  while (start < path.length && path[start] === '/') {
    start += 1;
  }
  return path.slice(start);
}

export function parseTar(buffer: Buffer): TarEntry[] {
  const entries: TarEntry[] = [];
  let offset = 0;
  while (offset + BLOCK <= buffer.length) {
    const header = buffer.subarray(offset, offset + BLOCK);
    if (header.every((byte) => byte === 0)) {
      break;
    }
    const name = readText(header, 0, 100);
    const prefix = readText(header, 345, 155);
    const size = readOctal(header, 124, 12);
    const mode = readOctal(header, 100, 8);
    const raw = prefix.length > 0 ? `${prefix}/${name}` : name;
    entries.push({
      path: normalizePath(raw),
      size,
      mode: modeString(mode),
      type: classify(header[156]),
    });
    offset += BLOCK + Math.ceil(size / BLOCK) * BLOCK;
  }
  return entries;
}

export function readArchive(file: string): TarEntry[] {
  const raw = readFileSync(file);
  const gzipped = raw.length >= 2 && raw[0] === 0x1f && raw[1] === 0x8b;
  return parseTar(gzipped ? gunzipSync(raw) : raw);
}

export function findDuplicates(entries: TarEntry[]): DuplicateGroup[] {
  const seen = new Map<string, number[]>();
  for (const entry of entries) {
    const sizes = seen.get(entry.path);
    if (sizes === undefined) {
      seen.set(entry.path, [entry.size]);
    } else {
      sizes.push(entry.size);
    }
  }
  const groups: DuplicateGroup[] = [];
  for (const [path, sizes] of seen) {
    if (sizes.length > 1) {
      groups.push({ path, count: sizes.length, sizes });
    }
  }
  groups.sort((left, right) => left.path.localeCompare(right.path));
  return groups;
}
