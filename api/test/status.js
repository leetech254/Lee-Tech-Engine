const { rejectUnlessAllowed, forward } = require('../../lib/test-proxy');

module.exports = async function handler(req, res) {
  if (rejectUnlessAllowed(req, res)) return;
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const requestId = typeof req.query.requestId === 'string' ? req.query.requestId : '';
  if (!requestId) return res.status(400).json({ error: 'requestId is required' });
  return forward(req, res, `/api/v1/transactions/status?requestId=${encodeURIComponent(requestId)}`);
};
