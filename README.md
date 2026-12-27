# LeeTec Engine API integration

Production-oriented examples for integrating LeeTec Engine M-Pesa STK Push payments into a website backend.

LeeTec Engine is an independent payment integration platform. It connects a backend to the supported M-Pesa payment flow using the merchant configuration in the LeeTec workspace.

## What is included

- `docs/integration-guide.md` — the complete integration guide and production checklist.
- `examples/node/leetec-client.mjs` — a dependency-free Node.js client using built-in `fetch`.
- `examples/node/server.mjs` — a small HTTP server showing the recommended order flow.
- `examples/node/leetec-client.test.mjs` — mock-based tests that never call the live payment API.
- `examples/python/leetec_client.py` — Python standard-library client.
- `examples/php/LeeTecClient.php` — PHP cURL client.
- `.env.example` — server configuration template with no credentials.

## Quick start

1. In LeeTec, activate a Till, PayBill, or Bank under **Workspace → Payout methods**.
2. Keep enough LeeTec wallet balance for applicable platform fees.
3. Copy `.env.example` to `.env` and set `LEETEC_API_KEY` on the server only.
4. Install a current Node.js release and run:

```bash
node examples/node/server.mjs
```

5. Create a payment from your own backend or test the example endpoint:

```bash
curl -X POST http://localhost:3000/payments \
  -H 'content-type: application/json' \
  -d '{"phoneNumber":"2547XXXXXXXX","amount":100,"accountReference":"ORDER-1001"}'
```

Use a phone number you control. The request accepts an STK prompt; it does not confirm that the customer paid.

## Payment state rule

Persist the returned `requestId` with your order. Check `GET /api/v1/transactions/status?requestId=...` and fulfil the order only when the final transaction status is `SUCCESS`. Reconcile the amount, phone number, account reference, and receipt before fulfilment.

## Security rule

Never put the LeeTec API key in browser JavaScript, a mobile app bundle, a public repository, or a client-visible response. The browser should call your backend, and your backend should call LeeTec.

## Official documentation

- [LeeTec developer documentation](https://leetec.online/docs)
- [LeeTec API reference](https://leetec.online/api-reference)
