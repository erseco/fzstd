# Tests

Requirements: Node.js, npm, the native zstd CLI, and (for browser tests) Playwright browsers.

```sh
npm ci
npm run build
FZSTD_SAVE_FIXTURES=/tmp/fzstd-fixtures.json npm test
FZSTD_FIXTURES=/tmp/fzstd-fixtures.json bun tests/compatibility.mjs
FZSTD_FIXTURES=/tmp/fzstd-fixtures.json deno run --allow-env --allow-read tests/compatibility.mjs
npx playwright install --with-deps chromium firefox webkit
npm run test:browser
```

Compatibility tests generate real compressed frames using the native CLI and
compare every decoded byte against the original. They cover one-shot, supplied
output buffers, and 17-byte, 4 KiB and 64 KiB streaming input chunks. ESM,
CommonJS and UMD are checked in the server runtimes, and ESM and UMD in Chromium,
Firefox and WebKit.

Original and extended regressions:

```sh
deno test --no-check tests/simple_cases_test.ts tests/dos_malformed_sequences_test.ts
bun test tests/streaming_regression_test.ts
# Large tests (substantial RAM and zstd on PATH)
deno test --no-check --allow-run=zstd tests/large_frame_overflow_test.ts
FZSTD_BIG_TESTS=1 bun test tests/streaming_regression_test.ts
```

The large-frame test generates a compressed frame exceeding 256 MiB; the
long-distance test creates a frame with approximately 100 MiB match distance.
Both compare to the uncompressed original.

```sh
npm run benchmark
# Optional controls: FZSTD_ROUNDS=48 FZSTD_BASELINE=<git-ref>
```

The benchmark compiles the baseline with the same TypeScript target, verifies
outputs, alternates decoder order and reports median MiB/s and the median /
interquartile range of paired throughput changes. Use an otherwise idle
machine for performance measurements. No timing threshold is enforced in CI.
