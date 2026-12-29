// Static file server for the end-to-end tests and `npm run demo`.
// Loopback only, confined to the repo root.
const { spawn } = require('node:child_process');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const types = { '.html': 'text/html', '.js': 'text/javascript' };

// Map a request URL to a file inside root, or null if it must not be served.
function resolveFile(root, url) {
  let pathname;
  try {
    pathname = decodeURIComponent(url.split('?')[0]);
  } catch (e) {
    return null; // malformed percent-encoding
  }
  const file = path.join(root, pathname);
  const segments = path.relative(root, file).split(path.sep);
  // Rejects '..' (outside root) as well as dotfiles such as .git
  if (segments.some(s => s.startsWith('.'))) return null;
  const stat = fs.statSync(file, { throwIfNoEntry: false });
  return stat && stat.isFile() ? file : null;
}

async function startServer(root = path.join(__dirname, '..')) {
  const server = http.createServer((req, res) => {
    let file = null;
    try {
      file = resolveFile(root, req.url);
    } catch (e) {
      // e.g. null bytes or unreadable paths: treat as not found
    }
    if (!file) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'text/plain' });
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return { server, origin: `http://127.0.0.1:${server.address().port}` };
}

module.exports = { startServer };

// Run directly (`npm run demo`): serve until interrupted and open the demo page.
if (require.main === module) {
  startServer().then(({ origin }) => {
    const url = `${origin}/examples/index.html`;
    console.log(`Demo running at ${url} (Ctrl+C to stop)`);
    const [cmd, ...args] = { darwin: ['open'], win32: ['cmd', '/c', 'start', ''] }[process.platform] || ['xdg-open'];
    spawn(cmd, [...args, url], { stdio: 'ignore' }).on('error', () => {}); // no opener: use the printed URL
  }).catch(e => { console.error(e); process.exit(1); });
}
