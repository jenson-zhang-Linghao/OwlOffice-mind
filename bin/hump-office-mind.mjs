#!/usr/bin/env node
import { readFile, realpath } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const host = '127.0.0.1';
const defaultPort = 49382;
const mimeTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.map', 'application/json; charset=utf-8'],
  ['.xml', 'application/xml; charset=utf-8'],
  ['.markdown', 'text/plain; charset=utf-8']
]);

function sendError(response, status, message) {
  response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  response.end(message);
}

async function serve(request, response, directory) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.setHeader('Allow', 'GET, HEAD');
    return sendError(response, 405, 'Method not allowed');
  }

  let url;
  let pathname;
  try {
    url = new URL(request.url, `http://${host}`);
    pathname = decodeURIComponent(url.pathname);
    if (pathname.includes('\0')) return sendError(response, 400, 'Invalid URL');
  } catch {
    return sendError(response, 400, 'Invalid URL');
  }

  if (pathname === '/en') {
    response.writeHead(308, { Location: `/en/${url.search}` });
    return response.end();
  }
  const relativePath = pathname.endsWith('/') ? pathname + 'index.html' : pathname;
  const contentType = mimeTypes.get(extname(relativePath));
  if (!contentType) return sendError(response, 404, 'File not found');

  const boundary = directory + sep;
  const candidate = resolve(directory, '.' + relativePath);
  if (!candidate.startsWith(boundary)) return sendError(response, 404, 'File not found');

  let bytes;
  try {
    const path = await realpath(candidate);
    if (!path.startsWith(boundary)) return sendError(response, 404, 'File not found');
    bytes = await readFile(path);
  } catch (error) {
    if (['ENOENT', 'ENOTDIR', 'EISDIR'].includes(error.code)) return sendError(response, 404, 'File not found');
    return sendError(response, 500, 'Could not read the editor file');
  }

  response.writeHead(200, { 'Content-Type': contentType, 'Content-Length': bytes.length });
  response.end(request.method === 'HEAD' ? undefined : bytes);
}

async function main() {
  const { values } = parseArgs({
    options: {
      port: { type: 'string', short: 'p', default: String(defaultPort) },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' }
    }
  });

  if (values.help) {
    console.log(`Usage: hump-office-mind [--port <number>]

Start the editor on ${host}. Open / for Chinese or /en/ for English.

  -p, --port <number>  Port to listen on (default: ${defaultPort})
  -h, --help           Show usage
  -v, --version        Show package version`);
    return;
  }
  if (values.version) {
    const manifest = new URL('../package.json', import.meta.url);
    console.log(JSON.parse(await readFile(manifest, 'utf8')).version);
    return;
  }

  const port = Number(values.port);
  if (!/^\d+$/.test(values.port) || port > 65535) throw new Error('Port must be a whole number from 0 to 65535.');

  const directory = await realpath(fileURLToPath(new URL('../dist/', import.meta.url)));
  const server = createServer((request, response) => serve(request, response, directory));
  server.once('error', error => {
    const message = error.code === 'EADDRINUSE' ? `Port ${port} is in use. Choose another port with --port.` : error.message;
    console.error(message);
    process.exitCode = 1;
  });
  server.listen(port, host, () => {
    const address = `http://${host}:${server.address().port}/`;
    console.log(`Mind Map Editor\n简体中文  ${address}\nEnglish   ${address}en/`);
  });
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
