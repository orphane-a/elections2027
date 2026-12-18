// Petit serveur local pour relire le site : node serve.mjs  -> http://localhost:8027
// Les adresses /api/feedback et /admin/retours sont relayées vers l'API des retours testeurs (node feedback/server.mjs),
// sur http://localhost:8080 par défaut (variable FEEDBACK_URL), comme le fait Nginx sur le serveur.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const API = new URL(process.env.FEEDBACK_URL || 'http://localhost:8080');
const T = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.txt': 'text/plain', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
http.createServer((q, s) => {
  if (/^\/(api\/feedback|admin\/retours)(\/|$)/.test(q.url)) {
    const p = http.request({ hostname: API.hostname, port: API.port, path: q.url, method: q.method, headers: q.headers }, (r) => { s.writeHead(r.statusCode, r.headers); r.pipe(s); });
    p.on('error', () => { s.writeHead(502); s.end('API des retours injoignable'); });
    return q.pipe(p);
  }
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(R, path.normalize(p)); if (!f.startsWith(R)) { s.writeHead(403); return s.end(); }
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end('404'); } s.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); s.end(d); });
}).listen((+process.env.PORT || +process.argv[2] || 8027), () => console.log(`http://localhost:${(+process.env.PORT || +process.argv[2] || 8027)}`));
