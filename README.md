# LeeTec Engine API integration

Use LeeTec Engine to start M-Pesa STK Push payments from a website backend and confirm the final transaction status before delivering an order, credit, or digital access.

LeeTec Engine is an independent payment integration platform. Your backend connects to the LeeTec REST API, while collections route through the active payout method configured in the LeeTec workspace.

## Start here

1. [Create a LeeTec workspace](https://leetec.online/login?mode=register).
2. Verify the account and activate a Till, PayBill, or Bank under **Workspace → Payout methods**.
3. Create an API key in the workspace API-key area.
4. Deploy the backend example or copy its routes into your website backend.
5. Set the server environment variables shown below.
6. Open the [public LeeTec STK Push tester](https://leetech254.github.io/Lee-Tech-Engine/) or build the form into your own website.
7. Send a prompt to a phone you control and confirm the final status before fulfilment.

Requests without an active payout method return `412 PAYOUT_METHOD_REQUIRED`. Insufficient LeeTec wallet balance returns `402 INSUFFICIENT_WALLET_FUNDS`.

## What this repository contains

- [`docs/integration-guide.md`](docs/integration-guide.md) — detailed API, security, status, error, and production guidance.
- [`docs/website-integration.md`](docs/website-integration.md) — complete copy-ready frontend, Node.js, Python, and PHP website flow.
- [`examples/node/leetec-client.mjs`](examples/node/leetec-client.mjs) — dependency-free Node.js client using built-in `fetch`.
- [`examples/node/server.mjs`](examples/node/server.mjs) — backend routes for creating payments and checking status.
- [`examples/node/stkpush.html`](examples/node/stkpush.html) — compact backend-served STK Push tester.
- [`examples/node/leetec-client.test.mjs`](examples/node/leetec-client.test.mjs) — mock tests that never call the live payment API.
- [`examples/python/leetec_client.py`](examples/python/leetec_client.py) — Python standard-library client.
- [`examples/php/LeeTecClient.php`](examples/php/LeeTecClient.php) — PHP cURL client.
- [`site/index.html`](site/index.html) — GitHub Pages developer portal with copy buttons.
- [`vercel.json`](vercel.json) — Vercel no-store response-header configuration.
- [`.github/workflows/pages.yml`](.github/workflows/pages.yml) — GitHub Pages deployment workflow.
- [`.env.example`](.env.example) — complete server environment template with no credentials.

## Server environment

Copy the template on the backend host and replace the API-key placeholder:

```bash
cp .env.example .env
```

Use these values on the server:

```dotenv
LEETEC_API_KEY=your_server_secret
LEETEC_BASE_URL=https://leetec.online
PORT=3000
```

`LEETEC_BASE_URL` is the LeeTec provider base URL. Do not put `LEETEC_API_KEY` in GitHub Pages, browser JavaScript, mobile app code, or a public repository.

For Node.js, load the environment file and start the backend with:

```bash
node --env-file=.env examples/node/server.mjs
```

## Public STK Push tester

Open the [LeeTec GitHub Pages tester](https://leetech254.github.io/Lee-Tech-Engine/). Enable the direct test mode, paste a restricted test API key, enter a Kenyan phone number you control, a positive whole-KES amount, and an order reference. Select **Send STK Push** and approve the prompt on the phone.

The public tester sends the request through the stateless Vercel proxy at `https://ref.leetec.online`. It accepts `07XXXXXXXX`, `01XXXXXXXX` (including `0116XXXXXX`), `2547XXXXXXXX`, or `2541XXXXXXXX` and converts the number to LeeTec’s `254...` format automatically. The temporary key is sent only for the request, is not configured as a Vercel secret, and is cleared from the page after the request.

### Deploy the temporary test proxy

Import this repository into Vercel with the default project settings: no build command, no output directory, and the repository root as the project root. Vercel automatically detects the Node.js serverless functions under `api/`, and the included `vercel.json` disables caching for proxy responses. Deploy it without a `LEETEC_API_KEY` environment variable, and attach the custom domain `ref.leetec.online`. The proxy endpoints are:

```text
POST https://ref.leetec.online/api/test/stkpush
GET  https://ref.leetec.online/api/test/status?requestId=...
```

The proxy forwards the temporary `Authorization: Bearer ...` header to LeeTec and does not save the key. Restrict the proxy CORS policy to `https://leetech254.github.io`. Use the normal server integration, not this temporary proxy, for production payments.

Use the server-side backend mode for production. Never paste a production key into a public website.

The first response means only that LeeTec accepted the prompt for processing. It does not prove that the customer paid. A customer may cancel, time out, or fail to approve the prompt.

## Confirm payment before fulfilment

Persist the `requestId` with the order. Check the status until the transaction reaches its final state. Fulfil the order only when the final status is exactly `SUCCESS`.

Before fulfilment, your backend must reconcile all of the following against the order in your database:

- amount
- customer phone number
- account reference
- provider receipt or transaction identifier
- request ID and order ID

Make fulfilment idempotent. Repeated status checks, webhook deliveries, browser refreshes, and backend retries must not create duplicate fulfilment.

## Copy-ready website code

The [public developer portal](https://leetech254.github.io/Lee-Tech-Engine/) has copy buttons for the environment, browser request, and server-side LeeTec request. The complete end-to-end implementation is in the [website integration guide](docs/website-integration.md). The reusable clients are available here:

- [Node.js examples](examples/node)
- [Python client](examples/python/leetec_client.py)
- [PHP client](examples/php/LeeTecClient.php)

A production website should call its same-origin backend route, not LeeTec directly:

```js
const response = await fetch('/payments', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    phoneNumber: '254712345678',
    amount: 100,
    accountReference: 'ORDER-1001'
  })
});

const accepted = await response.json();
```

Your backend adds the LeeTec authentication header and sends the provider request:

```js
const response = await fetch(`${process.env.LEETEC_BASE_URL}/api/v1/stkpush`, {
  method: 'POST',
  headers: {
    authorization: `Bearer ${process.env.LEETEC_API_KEY}`,
    'content-type': 'application/json'
  },
  body: JSON.stringify({ phoneNumber, amount, accountReference, requestId })
});
```

## Direct LeeTec API endpoints

The base URL is `https://leetec.online`.

### Create an STK Push

```http
POST /api/v1/stkpush
Authorization: Bearer YOUR_API_KEY
Content-Type: application/json
```

```json
{
  "phoneNumber": "254712345678",
  "amount": 100,
  "accountReference": "ORDER-1001",
  "requestId": "order-1001-attempt-1"
}
```

`phoneNumber`, `amount`, `accountReference`, and a unique `requestId` are required. LeeTec uses the active payout method configured in the workspace; no Till ID is required in the request.

### Check transaction status

```http
GET /api/v1/transactions/status?requestId=YOUR_REQUEST_ID
Authorization: Bearer YOUR_API_KEY
```

You can also review transaction history with `GET /api/v1/transactions`.

## Webhooks and polling

Merchant webhooks are optional. LeeTec records provider callbacks without requiring you to operate a merchant webhook endpoint. If signed webhooks are enabled for your workspace, verify each signature, persist the event before returning success, and handle duplicate deliveries safely.

If you use polling, use bounded backoff and stop after your business-defined timeout. A timeout is not payment success.

## Automated tests

The Node.js tests mock the network and never send a live payment:

```bash
node --test examples/node/leetec-client.test.mjs
```

The repository also passes Node.js syntax checks and Python compilation checks. Use a phone you control for any live STK Push test and follow your LeeTec workspace payment and fee requirements.

## Security checklist

- Keep the LeeTec API key on the backend.
- Use HTTPS for the website and backend.
- Add authentication, CSRF protection, and rate limiting before exposing payment routes to customers.
- Validate amount, phone number, account reference, and order ownership on the server.
- Persist and reuse a request ID when retrying the same payment.
- Do not fulfil on an accepted prompt; require final `SUCCESS` and reconciliation.
- Do not log API keys or return raw provider diagnostics to the browser.

## Official links

- [LeeTec account creation](https://leetec.online/login?mode=register)
- [LeeTec developer documentation](https://leetec.online/docs)
- [LeeTec API reference](https://leetec.online/api-reference)
- [LeeTec GitHub Pages tester](https://leetech254.github.io/Lee-Tech-Engine/)
- [Lee-Tech-Engine repository](https://github.com/leetech254/Lee-Tech-Engine)
