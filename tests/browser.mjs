import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { corpus } from './fixtures.mjs';
const cases = process.env.FZSTD_FIXTURES ? JSON.parse(readFileSync(process.env.FZSTD_FIXTURES, 'utf8')) : corpus();
const routes = new Map([
  ['/esm/index.mjs', '../esm/index.mjs'],
  ['/umd/index.js', '../umd/index.js'],
  ['/check-cases.mjs', './check-cases.mjs']
]);
const server = createServer((req, res) => {
  if (routes.has(req.url)) {
    res.writeHead(200, {'Content-Type': 'text/javascript'});
    res.end(readFileSync(new URL(routes.get(req.url), import.meta.url)));
  } else if (req.url === '/') {
    res.writeHead(200, {'Content-Type': 'text/html'});
    res.end('<!doctype html><meta charset="utf-8"><script src="/umd/index.js"></script>');
  } else { res.writeHead(404); res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
try {
  for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
    if (process.env.FZSTD_BROWSER && process.env.FZSTD_BROWSER !== name) continue;
    const executablePath = name === 'chromium' ? process.env.FZSTD_CHROMIUM_PATH : undefined;
    const browser = await engine.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
    try {
      const page = await browser.newPage();
      await page.goto('http://127.0.0.1:' + server.address().port);
      const results = await page.evaluate(async cases => {
        const { checkCases } = await import('/check-cases.mjs');
        const esm = await import('/esm/index.mjs');
        return [checkCases(esm, cases), checkCases(window.fzstd, cases)];
      }, cases);
      console.log(name + ' ' + browser.version() + ': ESM ' + results[0] + ', UMD ' + results[1] + ' checks passed');
    } finally { await browser.close(); }
  }
} finally { await new Promise(resolve => server.close(resolve)); }
