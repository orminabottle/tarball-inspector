import type { DuplicateGroup, TarEntry } from './tar.ts';

const UNITS = ['B', 'KiB', 'MiB', 'GiB'];

export function humanSize(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  if (unit === 0) {
    return `${value} B`;
  }
  return `${value.toFixed(1)} ${UNITS[unit]}`;
}

export function summarize(entries: TarEntry[]): string {
  const files = entries.filter((entry) => entry.type === 'file');
  const total = files.reduce((sum, entry) => sum + entry.size, 0);
  return `${entries.length} entries, ${files.length} files, ${humanSize(total)} uncompressed`;
}

export function renderEntries(entries: TarEntry[], limit: number): string {
  const visible = limit > 0 ? entries.slice(0, limit) : entries;
  const lines = visible.map((entry) => {
    const mode = entry.mode.padEnd(4, ' ');
    const size = humanSize(entry.size).padStart(9, ' ');
    const kind = entry.type.padEnd(4, ' ');
    return `${mode} ${size} ${kind} ${entry.path}`;
  });
  if (limit > 0 && entries.length > limit) {
    lines.push(`... ${entries.length - limit} more`);
  }
  return lines.join('\n');
}

export function renderDuplicates(groups: DuplicateGroup[]): string {
  if (groups.length === 0) {
    return 'no duplicate paths';
  }
  return groups
    .map((group) => {
      const sizes = group.sizes.map(humanSize).join(', ');
      return `${group.path} x${group.count} (${sizes})`;
    })
    .join('\n');
}
