const ALLOWED_ORIGIN = 'https://leetech254.github.io';
const LEETEC_BASE_URL = 'https://leetec.online';

function cors(req, res) {
  if (req.headers.origin === ALLOWED_ORIGIN) {
    res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Vary', 'Origin');
  }
}

function rejectUnlessAllowed(req, res) {
  cors(req, res);
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return true;
  }
  if (req.headers.origin && req.headers.origin !== ALLOWED_ORIGIN) {
    res.status(403).json({ error: 'Origin not allowed' });
    return true;
  }
  return false;
}

function apiKey(req, res) {
  const value = req.headers.authorization || '';
  if (!value.startsWith('Bearer ') || value.length <= 7) {
    res.status(401).json({ error: 'Use Authorization: Bearer TEMPORARY_LEETEC_API_KEY' });
    return null;
  }
  return value;
}

async function forward(req, res, path, options = {}) {
  const authorization = apiKey(req, res);
  if (!authorization) return;
  try {
    const upstream = await fetch(`${LEETEC_BASE_URL}${path}`, {
      method: options.method || req.method,
      headers: {
        authorization,
        accept: 'application/json',
        ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    });
    const text = await upstream.text();
    res.status(upstream.status);
    res.setHeader('content-type', upstream.headers.get('content-type') || 'application/json');
    res.send(text);
  } catch {
    res.status(502).json({ error: 'LeeTec request could not be reached' });
  }
}

module.exports = { rejectUnlessAllowed, forward };
