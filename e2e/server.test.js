// Checks that the e2e static server only serves files from inside its root.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { startServer } = require('./server');

let tmp, server;

// http.get, unlike fetch, sends '/../' without normalising it away
const get = url => new Promise((resolve, reject) => {
  http.get({ host: '127.0.0.1', port: server.address().port, path: url }, res => {
    let body = '';
    res.on('data', d => (body += d)).on('end', () => resolve({ status: res.statusCode, body }));
  }).on('error', reject);
});

before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nga11y-'));
  for (const [file, body] of [['site/ok.html', 'ok'], ['site/.git/config', 'private'], ['site-private/x.txt', 'private']]) {
    fs.mkdirSync(path.dirname(path.join(tmp, file)), { recursive: true });
    fs.writeFileSync(path.join(tmp, file), body);
  }
  ({ server } = await startServer(path.join(tmp, 'site')));
});

after(() => {
  if (server) server.close();
  if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
});

test('serves files inside the root', async () => {
  assert.deepEqual(await get('/ok.html?v=1'), { status: 200, body: 'ok' });
});

test('listens on loopback only', () => {
  assert.equal(server.address().address, '127.0.0.1');
});

for (const url of ['/../site-private/x.txt', '/%2e%2e/site-private/x.txt', '/.git/config', '/%', '/%00', '/', '/missing']) {
  test(`returns 404 for ${url}`, async () => {
    assert.equal((await get(url)).status, 404);
  });
}
