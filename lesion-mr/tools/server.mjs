// Web server for the page plus the room relay used by multi-user sessions.
//
//   node tools/server.mjs                 http://localhost:8080   (this computer only: page checks and tests)
//   node tools/server.mjs --https         https://<this computer's address>:8443   (headsets and phones on the same Wi-Fi)
//
// Headsets need HTTPS for mixed reality. --https creates a self-signed certificate the first time, so each
// device shows a certificate warning once; choose "Advanced" and continue.
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name, fallback) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : fallback; };
const secure = flag('--https');
const port = Number(value('--port', args.find((a) => /^\d+$/.test(a)) || (secure ? 8443 : 8080)));

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const served = ['index.html', 'src' + sep, 'vendor' + sep]; // nothing else in the folder is exposed
async function handler(req, res) {
  try {
    let p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^[/\\]+/, '');
    if (p === '' || p.endsWith(sep)) p += 'index.html';
    if (!served.some((s) => p === s || p.startsWith(s))) throw new Error('not served');
    const body = await readFile(join(root, p));
    res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found');
  }
}

const addresses = () => Object.values(os.networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => n.address);

async function certificate() {
  const dir = join(root, 'artifacts', 'cert'), keyFile = join(dir, 'key.pem'), certFile = join(dir, 'cert.pem'), ipFile = join(dir, 'addresses.txt');
  const ips = addresses().sort().join(',');
  if (existsSync(keyFile) && existsSync(certFile) && existsSync(ipFile) && (await readFile(ipFile, 'utf8')) === ips)
    return { key: await readFile(keyFile), cert: await readFile(certFile) };
  const { generate } = await import('selfsigned');
  const pems = await generate([{ name: 'commonName', value: 'lesion-mr' }], {
    days: 365, keySize: 2048,
    extensions: [{ name: 'subjectAltName', altNames: [{ type: 2, value: 'localhost' }, { type: 7, ip: '127.0.0.1' }, ...addresses().map((ip) => ({ type: 7, ip }))] }],
  });
  await mkdir(dir, { recursive: true });
  await writeFile(keyFile, pems.private); await writeFile(certFile, pems.cert); await writeFile(ipFile, ips);
  return { key: pems.private, cert: pems.cert };
}

const server = secure ? https.createServer(await certificate(), handler) : http.createServer(handler);

// Room relay: whatever one client sends goes to the others in the same room. The room logic lives in the page (src/net.js).
const rooms = new Map();
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 });
wss.on('connection', (socket, req) => {
  const room = (new URL(req.url, 'http://x').searchParams.get('room') || 'lobby').slice(0, 40);
  if (!rooms.has(room)) rooms.set(room, new Set());
  const members = rooms.get(room);
  if (members.size >= 32) { socket.close(1013, 'room full'); return; }
  members.add(socket);
  const relay = (text) => { for (const other of members) if (other !== socket && other.readyState === 1) other.send(text); };
  socket.on('message', (data) => {
    const text = data.toString();
    if (!socket.peerId) { try { const m = JSON.parse(text); if (typeof m.id === 'string') socket.peerId = m.id.slice(0, 16); } catch { return; } }
    relay(text);
  });
  socket.on('close', () => {
    members.delete(socket);
    if (socket.peerId) relay(JSON.stringify({ t: 'bye', id: socket.peerId }));
    if (!members.size) rooms.delete(room);
  });
  socket.on('error', () => {});
});

server.listen(port, () => {
  const scheme = secure ? 'https' : 'http';
  console.log(`Lesion MR teaching: ${scheme}://localhost:${port}/`);
  if (secure) for (const ip of addresses()) console.log(`  on this network: ${scheme}://${ip}:${port}/`);
  else console.log('  for headsets and phones on the same Wi-Fi, start it with --https');
});
