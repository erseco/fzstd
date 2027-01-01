import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

export const corpus = () => {
  const cases = [];
  const text = Buffer.from('Zstandard decompression: Unicode español 漢字 🐦.\n'.repeat(8000));
  const records = Buffer.from(Array.from({ length: 8000 }, (_, i) =>
    JSON.stringify({ id: i, device: i % 997, value: (i * 7919) % 65521, ok: i % 23 !== 0 })
  ).join('\n'));
  const random = Buffer.alloc(256 * 1024);
  let seed = 0x12345678;
  for (let i = 0; i < random.length; i++) {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    random[i] = seed;
  }
  const zstd = (input, args = []) => execFileSync('zstd', ['-q', '-c', ...args], { input, maxBuffer: 8 * 1024 * 1024 });
  for (const [name, raw] of [['empty', Buffer.alloc(0)], ['text', text], ['jsonl', records], ['random', random], ['zeroes', Buffer.alloc(400000)]]) {
    for (const level of ['-1', '-3', '-15']) {
      const compressed = zstd(raw, [level]);
      assert.deepEqual(zstd(compressed, ['-d']), raw);
      cases.push({ name: name + level, compressed, raw });
    }
  }
  const first = cases.find(c => c.name === 'text-3'), second = cases.find(c => c.name === 'jsonl-3');
  cases.push({ name: 'concatenated', compressed: Buffer.concat([first.compressed, second.compressed]), raw: Buffer.concat([first.raw, second.raw]) });
  // Skippable frame between standard frames.
  const pad = Buffer.from([0x50, 0x2a, 0x4d, 0x18, 3, 0, 0, 0, 1, 2, 3]);
  cases.push({ name: 'skippable', compressed: Buffer.concat([first.compressed, pad, second.compressed]), raw: Buffer.concat([first.raw, second.raw]) });
  cases.push({ name: 'no-checksum', compressed: zstd(text, ['--no-check']), raw: text });
  cases.push({ name: 'big-endian-26',
    compressed: Buffer.from('KLUv/SDd5QAAqGFieHl6LXRhaWwtMDEyMzQ1Njc4OQEARQpgAQ==', 'base64'),
    raw: Buffer.from('ab' + 'b'.repeat(200) + 'xyz-tail-0123456789') });
  const dir = mkdtempSync(join(tmpdir(), 'fzstd-fixtures-'));
  try {
    const dictionary = Buffer.from(Array.from({ length: 16000 }, (_, i) => (i * 7 + 13) % 256));
    const dictPath = join(dir, 'raw.dict');
    writeFileSync(dictPath, dictionary);
    const raw = Buffer.concat([dictionary.subarray(400, 8000), dictionary.subarray(100, 1000)]);
    const compressed = zstd(raw, ['-3', '-D', dictPath]);
    assert.deepEqual(zstd(compressed, ['-d', '-D', dictPath]), raw);
    cases.push({ name: 'raw-dictionary', compressed, raw, dictionary });
    cases.push({ name: 'raw-dictionary-concatenated', compressed: Buffer.concat([compressed, compressed]), raw: Buffer.concat([raw, raw]), dictionary });
    const samples = Array.from({ length: 60 }, (_, i) => {
      const file = join(dir, 'sample-' + i);
      const data = Array.from({ length: 38 }, (_, j) => JSON.stringify({
        station: i % 23, metric: j % 8, label: 'Canary monitoring sample', measurement: i * 19 + j * 7
      })).join('\n');
      writeFileSync(file, data);
      return file;
    });
    const trainedPath = join(dir, 'trained.dict');
    execFileSync('zstd', ['--train', '-q', '--maxdict=1024', '--dictID=4000000000', '-o', trainedPath, ...samples]);
    const trained = readFileSync(trainedPath);
    assert.equal(trained.readUInt32LE(4), 4000000000);
    const trainedRaw = Buffer.concat([readFileSync(samples[3]), readFileSync(samples[11]), readFileSync(samples[21])]);
    const dataPath = join(dir, 'data');
    writeFileSync(dataPath, trainedRaw);
    const trainedCompressed = execFileSync('zstd', ['-q', '-3', '-c', '-D', trainedPath, dataPath]);
    assert.deepEqual(zstd(trainedCompressed, ['-d', '-D', trainedPath]), trainedRaw);
    cases.push({ name: 'trained-dictionary', compressed: trainedCompressed, raw: trainedRaw, dictionary: trained });
  } finally { rmSync(dir, { recursive: true, force: true }); }
  return cases.map(({name,compressed,raw,dictionary}) => ({
    name, compressed: compressed.toString('base64'), raw: raw.toString('base64'),
    ...(dictionary ? {dictionary: dictionary.toString('base64')} : {})
  }));
};
