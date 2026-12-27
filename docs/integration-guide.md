# LeeTec Engine integration guide

This guide shows a safe server-side integration for LeeTec Engine M-Pesa STK Push payments.

## 1. Create and configure the LeeTec workspace

Create an account from the official [LeeTec workspace registration page](https://leetec.online/login?mode=register). After verification, add and activate a Till, PayBill, or Bank under **Workspace → Payout methods**. Collections route to the configured destination. Requests without an active destination return `412 PAYOUT_METHOD_REQUIRED`. Insufficient LeeTec wallet balance returns `402 INSUFFICIENT_WALLET_FUNDS`.

Create an API key in the workspace API-key area. Keep enough LeeTec wallet balance for applicable platform fees before running a live test.

LeeTec Engine is independent of Safaricom. Your application integrates with the LeeTec REST API and should describe the payment provider accurately to customers.

## 2. Keep credentials on the server

Use `https://leetec.online` as the base URL. Authenticate with either:

```http
Authorization: Bearer YOUR_API_KEY
```

or:

```http
x-api-key: YOUR_API_KEY
```

The examples use the Bearer form. Store the key in a server secret or environment variable. Do not expose it in browser JavaScript, mobile bundles, logs, error pages, or committed files.

For a hosted platform or third-party website, use its private app, server-side extension, webhook handler, or serverless function. If the platform only provides frontend JavaScript, add a small backend function; never place a production LeeTec key in a theme, plugin, mobile bundle, or browser code.

## 3. Create an STK Push

Call `POST /api/v1/stkpush` with JSON like this:

```json
{
  "phoneNumber": "2547XXXXXXXX",
  "amount": 100,
  "accountReference": "ORDER-1001",
  "requestId": "order-1001-attempt-1"
}
```

`phoneNumber`, `amount`, `accountReference`, and a unique `requestId` are required. The examples accept Kenyan numbers in `07XXXXXXXX`, `01XXXXXXXX` (including `0116XXXXXX`), `2547XXXXXXXX`, or `2541XXXXXXXX` format and normalize them to `254...`. Use a positive whole-KES amount. LeeTec routes the collection through the active payout method configured in the workspace; no Till ID is needed in the request.

Generate or persist the request ID in your order database before calling LeeTec. Reuse the same request ID only when retrying the same payment. Do not create a new request ID for an uncertain retry unless your business rules intentionally create a second payment attempt.

Equivalent cURL:

```bash
curl -X POST 'https://leetec.online/api/v1/stkpush' \
  -H 'authorization: Bearer YOUR_API_KEY' \
  -H 'content-type: application/json' \
  -d '{"phoneNumber":"2547XXXXXXXX","amount":100,"accountReference":"ORDER-1001","requestId":"order-1001-attempt-1"}'
```

An accepted API response means that the prompt was accepted for processing. It is not proof of payment.

## 4. Run the browser STK Push tester

The repository includes a small test page at `examples/node/stkpush.html`. It is served by the example backend, so the API key remains server-side.

Deploy the example server to a public Node.js host or add the same routes to your website backend. Configure the environment on the server:

```bash
cp .env.example .env
# Edit .env and set LEETEC_API_KEY to the key from your LeeTec workspace.
node --env-file=.env examples/node/server.mjs
```

Open the [LeeTec developer portal and tester](https://ref.leetec.online/), paste a restricted test API key, then enter a phone number you control in `07XXXXXXXX`, `01XXXXXXXX`, `2547XXXXXXXX`, or `2541XXXXXXXX` format, a whole-KES amount, and an order reference. Select **Send STK Push** and approve the prompt on the phone. The portal calls its same-origin Vercel test API, which forwards the request to LeeTec and polls the transaction status endpoint.

The public page also has copy buttons for the environment, browser, and server-side request snippets. Add authentication, CSRF protection, order persistence, rate limiting, and server-side order reconciliation before exposing a similar payment page to real customers.

The portal provides a **stateless one-time LeeTec test** for a restricted test key. The key is held only in page memory, is not persisted in `localStorage`, and is cleared from the input after the request. It is for temporary testing only; use the server-side backend mode for production and never use a production key in a public browser page.

If the test displays an unavailable-server error, confirm that the Vercel deployment and `ref.leetec.online` custom domain are active.

## 5. Use the Vercel developer portal

The repository serves the developer portal and temporary test API from [https://ref.leetec.online/](https://ref.leetec.online/). The test mode does not ask for a backend URL. It uses a restricted key in page memory and clears it after the request.

Deploy `examples/node/server.mjs` to a Node.js host and configure its server environment:

```dotenv
LEETEC_API_KEY=your_server_secret
LEETEC_BASE_URL=https://leetec.online
```

Use the server-side backend for production websites. The backend calls LeeTec with the API key and uses `LEETEC_BASE_URL` for the provider connection. The stateless Vercel test mode is for temporary testing only.

Use HTTPS for the deployed backend, add authentication and rate limiting, and keep API keys out of frontend source and browser storage.

## 6. Check status before fulfilment

Use:

```http
GET /api/v1/transactions/status?requestId=YOUR_REQUEST_ID
```

You can also review:

```http
GET /api/v1/transactions
```

Persist the provider response for audit and reconciliation. Fulfil an order only when the final status is exactly `SUCCESS`. Before fulfilment, compare the transaction amount, customer phone number, account reference, and receipt with the order. Make fulfilment idempotent so repeated status checks cannot create duplicate shipments, credits, or access grants.

## 7. Polling and webhooks

A merchant webhook is not required for LeeTec to record Safaricom callbacks. A backend may use a signed LeeTec webhook for automatic notifications when that feature is configured for the account. Verify the signature using the exact current LeeTec webhook instructions, reject invalid signatures, return a fast 2xx response after durable receipt, and process duplicate deliveries safely.

If your integration uses status polling instead, use a bounded backoff and stop after your business-defined timeout. Do not treat a timeout as success.

## 8. Error handling

Handle HTTP errors by status code and preserve the provider body for an internal diagnostic record. Never send the API key or full provider payload to the browser.

Known LeeTec workspace errors include:

| HTTP status | Code | Meaning | Operator action |
| --- | --- | --- | --- |
| `402` | `INSUFFICIENT_WALLET_FUNDS` | The LeeTec wallet cannot cover applicable platform fees. | Fund the wallet or contact the account operator. |
| `412` | `PAYOUT_METHOD_REQUIRED` | No active Till, PayBill, or Bank is available for routing. | Activate a payout method in the LeeTec workspace. |

Also handle authentication failures, validation errors, rate limits, network failures, and unexpected 5xx responses. Retry only transient network or server failures. Do not blindly retry validation, authentication, payout configuration, or insufficient-funds errors.

## 9. Recommended order state machine

1. Create an order with `PENDING_PAYMENT`.
2. Validate the amount and Kenyan phone number on your server.
3. Generate and persist a unique request ID.
4. Call LeeTec once for that request ID.
5. Save the provider response and show the customer that an STK prompt was sent.
6. Poll the status endpoint or process a verified webhook.
7. Move to `PAID` only after the final status is `SUCCESS` and reconciliation passes.
8. Move to an explicit failure or expiry state when the payment is not successful.

Do not trust an amount, status, receipt, or request ID supplied by the browser. Resolve those values from your database.

## 10. Test safely

Use a phone you control and follow the LeeTec workspace payment and fee requirements. The included automated tests mock the transport and never call the live API. Run them with:

```bash
node --test examples/node/leetec-client.test.mjs
```

## 11. Production checklist

- [ ] API key is stored in a server secret manager.
- [ ] Browser code calls your backend, not LeeTec directly.
- [ ] A payout method is active.
- [ ] `requestId` is unique per payment attempt and persisted.
- [ ] Amounts are positive whole KES values.
- [ ] The status endpoint is checked before fulfilment.
- [ ] Fulfilment is idempotent.
- [ ] Provider errors are logged without secrets.
- [ ] Webhook signatures are verified if webhooks are enabled.
- [ ] Duplicate webhook events and repeated status checks are safe.
- [ ] Test and live credentials are separated.

## Source links

- [LeeTec docs](https://leetec.online/docs)
- [LeeTec API reference](https://leetec.online/api-reference)
- [Create a LeeTec workspace](https://leetec.online/login?mode=register)
- [LeeTec Vercel developer portal](https://ref.leetec.online/)
