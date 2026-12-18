# tarball-inspector

A small inspection utility for tar and tar.gz archives. It walks the 512-byte
header blocks directly, so no external archive tooling is required, and reports
entry paths, sizes, modes, and repeated paths.

## Quick start

node --experimental-strip-types src/cli.ts bundle.tar.gz --dupes

Clone and run locally:

git clone https://github.com/orminabottle/tarball-inspector
cd tarball-inspector
node --experimental-strip-types src/cli.ts fixtures/sample.tar.gz

## Flags

| Flag | Argument | Default | Meaning |
| --- | --- | --- | --- |
| `--dupes` | none | off | Print a duplicate-path report after the listing. |
| `--limit` | integer | 0 | Show at most N entries; 0 prints everything. |
| `--json` | none | off | Emit a machine-readable object instead of text. |
| `-h`, `--help` | none | off | Print usage and exit. |

The positional argument is one path to a `.tar` or `.tar.gz` file. A gzip
stream is detected from the magic bytes rather than the file extension.

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | Archive read successfully, no duplicate paths reported. |
| 1 | Usage error, such as a missing path or a malformed `--limit`. |
| 2 | The archive could not be read or decompressed. |
| 3 | `--dupes` was given and at least one path repeats. |

## Sample output

$ node --experimental-strip-types src/cli.ts bundle.tar.gz --limit 3
4 entries, 4 files, 1.5 KiB uncompressed
0644    412 B file  bin/run.sh
0644    980 B file  lib/parse.sh
0644     40 B file  README
... 1 more

## Method notes

The parser assumes ustar headers. GNU long-name extensions and PAX extended
headers are skipped rather than decoded, so unusually long paths appear
truncated. Sparse files are reported with their header size, and hard links
are classified as links rather than files.

## Tests

node --experimental-strip-types --test tests/
