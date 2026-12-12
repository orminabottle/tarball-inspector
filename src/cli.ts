import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { findDuplicates, readArchive } from './tar.ts';
import type { TarEntry } from './tar.ts';
import { renderDuplicates, renderEntries, summarize } from './render.ts';

const USAGE = [
  'usage: tlist <archive> [--dupes] [--limit N] [--json]',
  '',
  '  --dupes       report repeated paths after the listing',
  '  --limit N     show at most N entries (0 shows all)',
  '  --json        print a JSON object instead of text',
  '  -h, --help    print this message',
].join('\n');

const OPTIONS = {
  dupes: { type: 'boolean', default: false },
  limit: { type: 'string' },
  json: { type: 'boolean', default: false },
  help: { type: 'boolean', short: 'h', default: false },
} as const;

function fail(message: string): number {
  console.error(message);
  return 1;
}

export function run(argv: string[]): number {
  let parsed: {
    values: { dupes: boolean; limit: string | undefined; json: boolean; help: boolean };
    positionals: string[];
  };
  try {
    parsed = parseArgs({ args: argv, allowPositionals: true, options: OPTIONS });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return fail(`${reason}\n${USAGE}`);
  }

  const { values, positionals } = parsed;
  if (values.help) {
    console.log(USAGE);
    return 0;
  }
  if (positionals.length !== 1) {
    return fail(USAGE);
  }

  let limit = 0;
  if (values.limit !== undefined) {
    limit = Number(values.limit);
    if (!Number.isInteger(limit) || limit < 0) {
      return fail('--limit expects a non-negative integer');
    }
  }

  const archive = positionals[0];
  let entries: TarEntry[];
  try {
    entries = readArchive(archive);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`cannot read ${archive}: ${reason}`);
    return 2;
  }

  const duplicates = findDuplicates(entries);
  if (values.json) {
    const payload = { summary: summarize(entries), entries, duplicates };
    console.log(JSON.stringify(payload, null, 2));
  } else {
    console.log(summarize(entries));
    console.log(renderEntries(entries, limit));
    if (values.dupes) {
      console.log('');
      console.log('duplicate paths:');
      console.log(renderDuplicates(duplicates));
    }
  }

  if (values.dupes && duplicates.length > 0) {
    return 3;
  }
  return 0;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = run(process.argv.slice(2));
}
