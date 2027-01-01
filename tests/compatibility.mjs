import * as esm from '../esm/index.mjs';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { corpus } from './fixtures.mjs';
import { checkCases } from './check-cases.mjs';
const cases = process.env.FZSTD_FIXTURES ? JSON.parse(readFileSync(process.env.FZSTD_FIXTURES, 'utf8')) : corpus();
if (process.env.FZSTD_SAVE_FIXTURES) writeFileSync(process.env.FZSTD_SAVE_FIXTURES, JSON.stringify(cases));
const require = createRequire(import.meta.url);
const context = { self: {} };
runInNewContext(readFileSync(new URL('../umd/index.js', import.meta.url), 'utf8'), context);
for (const [name, module] of [['ESM', esm], ['CJS', require('../lib/index.js')], ['UMD', context.self.fzstd]]) {
  console.log(name + ': ' + checkCases(module, cases) + ' checks passed (' + cases.length + ' fixtures)');
}
