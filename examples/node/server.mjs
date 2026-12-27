import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { LeeTecClient } from './leetec-client.mjs';

const client = new LeeTecClient({ apiKey: process.env.LEETEC_API_KEY, baseUrl: process.env.LEETEC_BASE_URL });
const port = Number(process.env.PORT || 3000);
const testerPage = fileURLToPath(new URL('./stkpush.html', import.meta.url));
const allowedOrigin = process.env.ALLOWED_ORIGIN || '';

function json(res, status, data) {
  res.writeHead(status, {
    'content-type': 'application/json',
    ...(allowedOrigin ? { 'access-control-allow-origin': allowedOrigin, vary: 'Origin' } : {}),
  });
  res.end(JSON.stringify(data));
}
function body(req) {
  return new Promise((resolve, reject) => { let raw = ''; req.on('data', c => raw += c); req.on('end', () => { try { resolve(JSON.parse(raw || '{}')); } catch { reject(new Error('Request body must be valid JSON')); } }); req.on('error', reject); });
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (req.method === 'OPTIONS' && (url.pathname === '/payments' || url.pathname === '/payments/status')) {
      res.writeHead(204, {
        ...(allowedOrigin ? { 'access-control-allow-origin': allowedOrigin, vary: 'Origin' } : {}),
        'access-control-allow-methods': 'GET, POST, OPTIONS',
        'access-control-allow-headers': 'content-type',
      });
      res.end();
      return;
    }
    if (req.method === 'GET' && url.pathname === '/stkpush') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(await readFile(testerPage));
      return;
    }
    if (req.method === 'POST' && url.pathname === '/payments') {
      const input = await body(req);
      const requestId = input.requestId || `web-${randomUUID()}`;
      const result = await client.createStkPush({ ...input, requestId, tillId: process.env.LEETEC_TILL_ID || undefined });
      return json(res, 202, { accepted: true, requestId, provider: result });
    }
    if (req.method === 'GET' && url.pathname === '/payments/status') {
      return json(res, 200, await client.getTransactionStatus(url.searchParams.get('requestId')));
    }
    return json(res, 404, { error: 'not_found' });
  } catch (error) {
    const status = error.status && error.status >= 400 && error.status < 500 ? error.status : 400;
    return json(res, status, { error: error.name === 'LeeTecApiError' ? 'provider_error' : 'request_error', message: error.message, code: error.code });
  }
}).listen(port, () => console.log(`LeeTec example server listening on http://localhost:${port}`));
