import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import ts from 'typescript';

const ref = process.env.FZSTD_BASELINE || '4527daeb1fd8e5c3cff89262fc0d779593e5f2fd';
const baselineSource = execFileSync('git', ['show', ref + ':src/index.ts'], { encoding: 'utf8' });
const code = ts.transpileModule(baselineSource, {
  compilerOptions: { target: ts.ScriptTarget.ES5, module: ts.ModuleKind.ESNext }
}).outputText;
const [before, after] = await Promise.all([
  import('data:text/javascript;base64,' + Buffer.from(code).toString('base64')),
  import('../esm/index.mjs')
]);
const MiB = 1024 ** 2;
const inputs = [
  ['source', Buffer.from(Object.values(process.binding('natives')).join('\n')).subarray(0, 4 * MiB)],
  ['JSONL', Buffer.from(Array.from({ length: 60000 }, (_, i) => JSON.stringify({
    id: i, device: i % 997, kind: ['load', 'save', 'search'][i % 3], value: (i * 7919) % 65521, ok: i % 23 !== 0
  })).join('\n'))],
  ['repetitive text', Buffer.from('hello world '.repeat(11000))]
];
const percentile = (values, p) => {
  const a = [...values].sort((a, b) => a - b);
  const x = (a.length - 1) * p, k = Math.floor(x);
  return a[k] + (a[Math.min(k + 1, a.length - 1)] - a[k]) * (x - k);
};
const batch = (decode, input, count) => {
  const start = performance.now();
  let total = 0;
  for (let i = 0; i < count; i++) total += decode(input).length;
  return { ms: performance.now() - start, total };
};
function stream(module, z) {
  const chunks = [];
  const d = new module.Decompress(c => chunks.push(c));
  for (let i = 0; i < z.length; i += 65536) d.push(z.subarray(i, i + 65536), i + 65536 >= z.length);
  return Buffer.concat(chunks);
}
const rows = [];
const rounds = +(process.env.FZSTD_ROUNDS || 16);
for (const [name, raw] of inputs) {
  const z = execFileSync('zstd', ['-q', '-3', '-c'], { input: raw, maxBuffer: 8 * MiB });
  for (const mode of name === 'repetitive text' ? ['one-shot'] : ['one-shot', 'streaming']) {
    const decoders = [before, after].map(module => mode === 'one-shot' ? module.decompress : z => stream(module, z));
    for (const decode of decoders) assert.deepEqual(Buffer.from(decode(z)), raw);
    const count = name === 'repetitive text' ? 350 : 5;
    const timings = [];
    for (let r = -4; r < rounds; r++) {
      const pair = [];
      for (const i of r % 2 ? [1, 0] : [0, 1]) pair[i] = batch(decoders[i], z, count);
      assert.equal(pair[0].total, pair[1].total);
      if (r >= 0) timings.push(pair.map(p => p.ms));
    }
    const change = timings.map(([a, b]) => 100 * (a / b - 1));
    rows.push({ name, mode, pairs: timings.length, raw: raw.length, compressed: z.length,
      before: percentile(timings.map(p => count * raw.length / MiB / (p[0] / 1000)), .5),
      after: percentile(timings.map(p => count * raw.length / MiB / (p[1] / 1000)), .5),
      change: [.25, .5, .75].map(p => percentile(change, p)) });
  }
}
const umd = readFileSync(new URL('../umd/index.js', import.meta.url));
console.log(JSON.stringify({ node: process.version, v8: process.versions.v8, baseline: ref, rows,
  umdBytes: umd.length, umdGzipBytes: gzipSync(umd, { level: 9 }).length }, null, 2));
