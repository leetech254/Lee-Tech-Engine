const DEFAULT_BASE_URL = 'https://leetec.online';

export class LeeTecApiError extends Error {
  constructor(message, { status, code, body } = {}) {
    super(message);
    this.name = 'LeeTecApiError';
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

export class LeeTecClient {
  constructor({ apiKey, baseUrl = DEFAULT_BASE_URL, fetchImpl = globalThis.fetch } = {}) {
    if (!apiKey) throw new Error('LEETEC_API_KEY is required');
    if (typeof fetchImpl !== 'function') throw new Error('A fetch implementation is required');
    this.apiKey = apiKey;
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.fetch = fetchImpl;
  }

  async request(path, { method = 'GET', body, signal } = {}) {
    const response = await this.fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        accept: 'application/json',
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal,
    });
    const text = await response.text();
    let payload = null;
    try { payload = text ? JSON.parse(text) : null; } catch { payload = text; }
    if (!response.ok) {
      const code = payload && typeof payload === 'object' ? (payload.code || payload.error?.code) : undefined;
      throw new LeeTecApiError(`LeeTec request failed with HTTP ${response.status}`, { status: response.status, code, body: payload });
    }
    return payload;
  }

  createStkPush({ phoneNumber, amount, accountReference, requestId, tillId }) {
    if (!/^254\d{9}$/.test(String(phoneNumber))) throw new Error('phoneNumber must be a Kenyan number in 254XXXXXXXXX format');
    if (!Number.isInteger(amount) || amount <= 0) throw new Error('amount must be a positive whole-KES integer');
    if (!accountReference) throw new Error('accountReference is required');
    if (!requestId) throw new Error('requestId is required');
    return this.request('/api/v1/stkpush', { method: 'POST', body: { phoneNumber, amount, accountReference, requestId, ...(tillId ? { tillId } : {}) } });
  }

  getTransactionStatus(requestId) {
    if (!requestId) throw new Error('requestId is required');
    return this.request(`/api/v1/transactions/status?requestId=${encodeURIComponent(requestId)}`);
  }

  listTransactions() { return this.request('/api/v1/transactions'); }
}
