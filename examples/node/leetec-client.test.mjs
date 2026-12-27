import test from 'node:test';
import assert from 'node:assert/strict';
import { LeeTecClient, LeeTecApiError } from './leetec-client.mjs';

test('creates an STK Push with Bearer auth and JSON', async () => {
  let call;
  const client = new LeeTecClient({ apiKey: 'test-key', fetchImpl: async (url, options) => { call = { url, options }; return new Response('{"accepted":true}', { status: 202 }); } });
  const result = await client.createStkPush({ phoneNumber: '254712345678', amount: 100, accountReference: 'ORDER-1', requestId: 'req-1' });
  assert.deepEqual(result, { accepted: true });
  assert.equal(call.url, 'https://leetec.online/api/v1/stkpush');
  assert.equal(call.options.headers.authorization, 'Bearer test-key');
  assert.deepEqual(JSON.parse(call.options.body), { phoneNumber: '254712345678', amount: 100, accountReference: 'ORDER-1', requestId: 'req-1' });
});

test('encodes requestId in status lookup', async () => {
  let url;
  const client = new LeeTecClient({ apiKey: 'test-key', fetchImpl: async input => { url = input; return new Response('{"status":"SUCCESS"}', { status: 200 }); } });
  await client.getTransactionStatus('order/1');
  assert.equal(url, 'https://leetec.online/api/v1/transactions/status?requestId=order%2F1');
});

test('surfaces provider status and code', async () => {
  const client = new LeeTecClient({ apiKey: 'test-key', fetchImpl: async () => new Response('{"code":"PAYOUT_METHOD_REQUIRED"}', { status: 412 }) });
  await assert.rejects(() => client.listTransactions(), error => error instanceof LeeTecApiError && error.status === 412 && error.code === 'PAYOUT_METHOD_REQUIRED');
});
