# Build a LeeTec payment page

This guide gives developers a complete website flow. The browser calls your website backend with same-origin routes. The backend calls LeeTec with the secret API key.

## 1. Configure the server

Create a LeeTec workspace at [https://leetec.online/login?mode=register](https://leetec.online/login?mode=register), activate a payout method, and create an API key.

Create `.env` on the server:

```dotenv
LEETEC_API_KEY=your_server_secret
LEETEC_BASE_URL=https://leetec.online
PORT=3000
```

Never put a production `LEETEC_API_KEY` in frontend JavaScript. The Vercel deployment also includes a temporary stateless test API under `api/test/`; it receives a restricted test key only in the request and does not require a LeeTec key environment variable.

### Vercel developer portal and temporary tester

Deploy this repository to Vercel and attach `ref.leetec.online` as its custom domain. The root of `https://ref.leetec.online/` serves the developer portal and tester. Do **not** configure `LEETEC_API_KEY` in Vercel for this temporary test mode. The portal calls these same-origin routes:

```text
POST https://ref.leetec.online/api/test/stkpush
GET  https://ref.leetec.online/api/test/status?requestId=...
```

The API forwards the temporary Bearer key to LeeTec and does not persist it. Same-origin requests on `ref.leetec.online` do not need cross-origin configuration. This test mode is for restricted testing only; use a server-side secret for production.

## Choose the production integration for your platform

Use the following rule for any hosted platform, CMS, mobile app, or website builder:

1. **If the platform has a server-side extension, private app, backend route, or webhook handler:** call LeeTec from that trusted server-side component. Store `LEETEC_API_KEY` in the platform’s encrypted secrets, not in page settings or theme code.
2. **If the platform supports serverless functions:** create one function for starting the payment and one for checking status, using the same request and response shapes shown below. Keep the key in the function’s secret configuration.
3. **If the platform only supports browser JavaScript:** add a small backend/serverless function outside the platform. A frontend-only integration cannot safely use a production LeeTec key.

The standard production flow is always:

```text
Customer browser or app
  → your platform backend/serverless function
  → LeeTec API
  → status polling or verified webhook
  → your order database
```

Your backend should validate the order amount and ownership, generate and persist a unique `requestId`, send the STK Push, and reconcile the final status before fulfilment. Do not trust an amount, reference, status, or receipt supplied only by the browser.

## 2. Add a payment button to the website

```html
<form id="payment-form">
  <label>
    M-Pesa phone number
    <input name="phoneNumber" placeholder="07XXXXXXXX, 0116XXXXXX, or 2547XXXXXXXX" pattern="(?:0[17][0-9]{8}|254[17][0-9]{8})" required>
  </label>
  <label>
    Amount in KES
    <input name="amount" type="number" min="1" step="1" required>
  </label>
  <label>
    Order reference
    <input name="accountReference" placeholder="ORDER-1001" required>
  </label>
  <button type="submit">Pay with M-Pesa</button>
</form>
<pre id="payment-result" aria-live="polite"></pre>
<script>
  const form = document.querySelector('#payment-form');
  const result = document.querySelector('#payment-result');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const digits = data.phoneNumber.replace(/\D/g, '');
    data.phoneNumber = /^0[17]/.test(digits) ? '254' + digits.slice(1) : digits;
    data.amount = Number(data.amount);
    result.textContent = 'Sending STK Push…';
    const response = await fetch('/payments', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(data)
    });
    const accepted = await response.json();
    if (!response.ok) {
      result.textContent = accepted.message || 'Payment request failed';
      return;
    }
    result.textContent = 'Approve the prompt on your phone…';
    for (let attempt = 0; attempt < 12; attempt += 1) {
      await new Promise(resolve => setTimeout(resolve, 5000));
      const statusResponse = await fetch(
        '/payments/status?requestId=' + encodeURIComponent(accepted.requestId)
      );
      const status = await statusResponse.json();
      result.textContent = 'Payment status: ' + (status.status || status.transactionStatus || 'PENDING');
      if (String(status.status || status.transactionStatus).toUpperCase() === 'SUCCESS') break;
    }
  });
</script>
```

## 3. Node.js backend

The repository contains a complete client in [`examples/node/leetec-client.mjs`](../examples/node/leetec-client.mjs). The essential server flow is:

```js
import { randomUUID } from 'node:crypto';
import { LeeTecClient } from './leetec-client.mjs';

const leeTec = new LeeTecClient({
  apiKey: process.env.LEETEC_API_KEY,
  baseUrl: process.env.LEETEC_BASE_URL
});

// POST /payments
const requestId = `order-${randomUUID()}`;
const accepted = await leeTec.createStkPush({
  phoneNumber: '254712345678',
  amount: 100,
  accountReference: 'ORDER-1001',
  requestId
});

// GET /payments/status?requestId=...
const status = await leeTec.getTransactionStatus(requestId);
```

Start the included example with:

```bash
node --env-file=.env examples/node/server.mjs
```

## 4. Python backend

```python
import os
from examples.python.leetec_client import LeeTecClient

client = LeeTecClient(
    api_key=os.environ["LEETEC_API_KEY"],
    base_url=os.environ.get("LEETEC_BASE_URL", "https://leetec.online"),
)

accepted = client.create_stk_push(
    phone_number="254712345678",
    amount=100,
    account_reference="ORDER-1001",
    request_id="order-1001-attempt-1",
)

status = client.get_transaction_status("order-1001-attempt-1")
```

Use [`examples/python/leetec_client.py`](../examples/python/leetec_client.py) as the reusable client.

## 5. PHP backend

```php
<?php
require_once __DIR__ . '/LeeTecClient.php';

$client = new LeeTecClient(
    getenv('LEETEC_API_KEY'),
    getenv('LEETEC_BASE_URL') ?: 'https://leetec.online'
);

$accepted = $client->createStkPush(
    '254712345678',
    100,
    'ORDER-1001',
    'order-1001-attempt-1'
);

$status = $client->getTransactionStatus('order-1001-attempt-1');
```

Use [`examples/php/LeeTecClient.php`](../examples/php/LeeTecClient.php) as the reusable client.

## 6. Keep an order record

Before calling LeeTec, create an order in your database:

```text
order_id: ORDER-1001
status: PENDING_PAYMENT
amount: 100
phone_number: 254712345678
account_reference: ORDER-1001
request_id: order-1001-attempt-1
```

The browser must not decide the amount, order ownership, or fulfilment result. Load those values from the server-side order record.

## 7. Confirm before fulfilment

An accepted STK Push is only a prompt. It is not proof of payment. Check the transaction status and fulfil only when the final status is exactly `SUCCESS`.

Reconcile the status against the stored order:

```js
const paid = status.status === 'SUCCESS'
  && status.amount === order.amount
  && status.phoneNumber === order.phoneNumber
  && status.accountReference === order.accountReference;

if (paid && order.status !== 'PAID') {
  await markOrderPaidOnce(order.id);
  await fulfilOrderOnce(order.id);
}
```

Use the exact response fields returned by LeeTec for your workspace when implementing reconciliation. Persist the provider response for audit and handle repeated status checks safely.

## 8. Common errors

- `402 INSUFFICIENT_WALLET_FUNDS`: fund the LeeTec wallet for applicable platform fees.
- `412 PAYOUT_METHOD_REQUIRED`: activate a Till, PayBill, or Bank in the LeeTec workspace.
- `401` or `403`: check the server API key and its permissions.
- Validation errors: check the Kenyan phone format, positive whole-KES amount, account reference, and unique request ID.

## 9. Test safely

Use the [LeeTec developer portal and tester](https://ref.leetec.online/) with a restricted test key. The key is held in memory and cleared after the request. The repository’s automated tests mock the network:

```bash
node --test examples/node/leetec-client.test.mjs
```

## API reference

- [LeeTec account creation](https://leetec.online/login?mode=register)
- [LeeTec documentation](https://leetec.online/docs)
- [LeeTec API reference](https://leetec.online/api-reference)
