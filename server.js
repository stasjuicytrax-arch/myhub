import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const port = 4173;
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/public/style.css', ['public/style.css', 'text/css; charset=utf-8']],
  ...['app', 'views', 'forms', 'domain', 'storage', 'hero', 'icons', 'profile'].map(name =>
    ['/public/' + name + '.js', ['public/' + name + '.js', 'text/javascript; charset=utf-8']]),
  ['/setup.json', ['private/setup.json', 'application/json; charset=utf-8']],
  ['/design/assets/Manrope.ttf', ['design/assets/Manrope.ttf', 'font/ttf']],
  ...['mark', 'impulse', 'myhub-dark', 'myhub-light'].map(name =>
    ['/design/assets/' + name + '.svg', ['design/assets/' + name + '.svg', 'image/svg+xml']]),
  ['/design/assets/summit.jpg', ['design/assets/summit.jpg', 'image/jpeg']],
  ['/design/assets/film-grain.png', ['design/assets/film-grain.png', 'image/png']]
]);

createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  res.setHeader('Cache-Control', 'no-cache');
  if (req.headers.host !== '127.0.0.1:' + port || req.headers['sec-fetch-site'] === 'cross-site') {
    res.writeHead(403).end();
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const route = files.get(req.url.split('?')[0]);
  if (!route) {
    res.writeHead(404).end();
    return;
  }
  try {
    const data = await readFile(new URL(route[0], import.meta.url));
    res.writeHead(200, { 'Content-Type': route[1], 'Content-Length': data.length });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch (error) {
    if (error.code !== 'ENOENT') console.error(error.message);
    const status = error.code === 'ENOENT' ? (req.url === '/setup.json' ? 204 : 404) : 500;
    res.writeHead(status).end();
  }
}).listen(port, '127.0.0.1', () => {
  console.log('My Hub · http://127.0.0.1:' + port);
});
