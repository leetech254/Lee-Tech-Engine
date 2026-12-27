const { rejectUnlessAllowed, forward } = require('../../lib/test-proxy');

module.exports = async function handler(req, res) {
  if (rejectUnlessAllowed(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  return forward(req, res, '/api/v1/stkpush', { method: 'POST', body: req.body });
};
