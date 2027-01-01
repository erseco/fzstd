# fzstd (maintained fork)

Pure JavaScript Zstandard decompression, including streaming and dictionary support.
This is a compatible, MIT-licensed fork of [101arrowz/fzstd](https://github.com/101arrowz/fzstd), originally written by Arjun Barrett.
It integrates upstream correctness fixes while preserving the original synchronous API, ESM, CommonJS, UMD, and TypeScript declarations.
There are no runtime dependencies.

[![Tests](https://github.com/erseco/fzstd/actions/workflows/test.yml/badge.svg)](https://github.com/erseco/fzstd/actions/workflows/test.yml)

## Installation

The planned npm package for this fork is `@erseco/fzstd@0.2.0`. After publication:

```sh
npm install @erseco/fzstd
# Or keep existing bare imports:
npm install fzstd@npm:@erseco/fzstd
```

```js
import { decompress, Decompress } from '@erseco/fzstd';
const compressed = new Uint8Array(await fetch('/data.zst').then(r => r.arrayBuffer()));
const output = decompress(compressed);
```

CommonJS: `const { decompress, Decompress } = require('@erseco/fzstd');`
Deno can import from `npm:@erseco/fzstd`. The built `umd/index.js` exposes the global `fzstd` when loaded as a browser script.

### Output buffer

If you know the decompressed size, supply an appropriately sized buffer.
Concatenated frames are written consecutively into the same buffer.
The returned value is the caller's buffer, including unused capacity.

```js
const buffer = new Uint8Array(expectedSize);
decompress(compressed, buffer);
```

### Streaming

```js
const decoder = new Decompress((chunk, final) => {
  // Process each chunk; final indicates end of input.
});
decoder.push(chunk1);
decoder.push(chunk2, true);
// Alternatively, finish with decoder.push(new Uint8Array(0), true).
```

### Dictionaries

The optional third parameter accepts either a Zstandard-formatted dictionary
or raw dictionary bytes. Load a dictionary before pushing the first stream chunk.

```js
const output = decompress(compressed, undefined, dictionary);
const decoder = new Decompress((chunk, final) => { /* consume */ });
decoder.loadDictionary(dictionary);
decoder.push(compressed, true);
```

The dictionary supplied must be the one used to encode the frame. A formatted
dictionary ID mismatch is reported as `ZstdErrorCode.WrongDictionary`.

## Limits

- This package implements decompression. It does not compress data.
- The accepted frame window is approximately 2 GiB. Memory, typed-array size, and frame limits still apply.
- The decoder does not currently verify the optional Zstandard frame content checksum. Do not use decompression alone as an integrity or authenticity check.
- Bound inputs and memory when processing untrusted data. Prefer a native or WASM implementation for workloads requiring stronger resource controls or very large windows.

## Validation

```sh
npm ci
npm run build
npm test                        # native zstd CLI required
npm run test:browser            # install browsers with npx playwright install
npm run benchmark               # compare pinned upstream commit, requires its Git history
```

The CI also runs Bun and Deno tests and the large-frame and long-distance regression tests.
See [tests/README.md](tests/README.md) for details.

## Credits and upstream

All original MIT copyright and license notices are retained. The integrated contributions are:

| Upstream | Contributors | Change |
| --- | --- | --- |
| [#18](https://github.com/101arrowz/fzstd/pull/18) | @handlerug, @Shane98c | Dictionary support and dictionary history fixes |
| [#21](https://github.com/101arrowz/fzstd/pull/21) | @rasmusfaber | Large compressed frames |
| [#22](https://github.com/101arrowz/fzstd/pull/22) | @erseco | Long-distance backreferences and regressions |
| [#23](https://github.com/101arrowz/fzstd/pull/23) | @erseco | Test CI |
| [#24](https://github.com/101arrowz/fzstd/pull/24) | @spokodev | Sequence output bounds |
| [#25](https://github.com/101arrowz/fzstd/pull/25) | @gwendall | Concatenated frames with an output buffer |
| [#26](https://github.com/101arrowz/fzstd/issues/26) | @glasstiger | Byte-order-independent length tables and repeat offsets |

Upstream contributions remain open for review independently. This fork is not an official release of the original project.
