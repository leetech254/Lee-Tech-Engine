# LeeTec Engine API integration

Production-oriented examples for integrating LeeTec Engine M-Pesa STK Push payments into a website backend.

LeeTec Engine is an independent payment integration platform. It connects a backend to the supported M-Pesa payment flow using the merchant configuration in the LeeTec workspace.

## What is included

- `docs/integration-guide.md` — the complete integration guide and production checklist.
- `examples/node/leetec-client.mjs` — a dependency-free Node.js client using built-in `fetch`.
- `examples/node/server.mjs` — a small HTTP server showing the recommended order flow.
- `examples/node/stkpush.html` — a browser form for sending a test STK Push through the server.
- `examples/node/leetec-client.test.mjs` — mock-based tests that never call the live payment API.
- `examples/python/leetec_client.py` — Python standard-library client.
- `examples/php/LeeTecClient.php` — PHP cURL client.
- `site/index.html` — the GitHub Pages developer portal and configurable browser tester.
- `.github/workflows/pages.yml` — automatic GitHub Pages deployment from `main`.
- `.env.example` — server configuration template with no credentials.

## End-to-end browser test

### 1. Create a LeeTec workspace

Open the official [LeeTec account creation page](https://leetec.online/login?mode=register). Create and verify your account, then open the workspace dashboard.

### 2. Configure where collections should go

In the workspace, open **Payout methods** and add and activate the Till, PayBill, or Bank that should receive collections. Requests without an active destination return `412 PAYOUT_METHOD_REQUIRED`.

Keep sufficient LeeTec wallet balance for applicable platform fees. Insufficient balance returns `402 INSUFFICIENT_WALLET_FUNDS`.

### 3. Create an API key

Create an API key from the workspace API-key area. Copy it once into your server environment. Never paste it into `stkpush.html`, browser code, a mobile app, or a public repository.

### 4. Deploy the backend

Deploy `examples/node/server.mjs` to a public Node.js server or your existing website backend. Copy the environment template and set the server secrets:

```bash
cp .env.example .env
# Edit .env and replace LEETEC_API_KEY with your LeeTec workspace key.
node --env-file=.env examples/node/server.mjs
```

### 5. Open the public STK Push tester

Open the [LeeTec GitHub Pages tester](https://leetech254.github.io/Lee-Tech-Engine/). Enter your public backend URL, a Kenyan phone number you control, a positive whole-KES amount, and an order reference. Select **Send STK Push**, then approve the prompt on the phone.

The page calls your backend. It never calls LeeTec directly and never receives the API key. It polls the backend status route for up to one minute and displays the provider response.

### 6. Confirm the payment correctly

The first response only means that the prompt was accepted. It is not confirmation of payment. Fulfil an order only when the final transaction status is `SUCCESS`. Reconcile the amount, phone number, account reference, and receipt in your backend before fulfilment.

### 7. Copy the integration code

The [public developer portal](https://leetech254.github.io/Lee-Tech-Engine/) includes copy buttons for the server environment, browser request, and server-side LeeTec request. The repository also contains complete [Node.js, Python, and PHP examples](https://github.com/leetech254/Lee-Tech-Engine/tree/main/examples).

### 8. Run automated tests

The tests mock the network and never send a live payment:

```bash
node --test examples/node/leetec-client.test.mjs
```

## GitHub Pages website

The static developer portal is deployed at [https://leetech254.github.io/Lee-Tech-Engine/](https://leetech254.github.io/Lee-Tech-Engine/) by the GitHub Actions workflow. GitHub Pages cannot safely store a LeeTec API key, so the page asks for the public URL of your backend.

Deploy `examples/node/server.mjs` to a server that supports Node.js, or copy the route into your existing backend. Set these server-side environment variables:

```dotenv
LEETEC_API_KEY=your_server_secret
LEETEC_BASE_URL=https://leetec.online
ALLOWED_ORIGIN=https://leetech254.github.io
```

Open the Pages site, enter that backend URL, and use the STK Push form. The static site sends requests to your backend, while the backend adds the LeeTec authentication header. Do not set `LEETEC_API_KEY` in GitHub Pages, frontend JavaScript, or a browser-visible `.env` file.

For a production website, copy the same backend pattern into your application server and keep order creation, request IDs, status reconciliation, fulfilment, authentication, CSRF protection, and rate limiting on the server.

## Payment state rule

Persist the returned `requestId` with your order. Check `GET /api/v1/transactions/status?requestId=...` and fulfil the order only when the final transaction status is `SUCCESS`. Reconcile the amount, phone number, account reference, and receipt before fulfilment.

## Security rule

Never put the LeeTec API key in browser JavaScript, a mobile app bundle, a public repository, or a client-visible response. The browser should call your backend, and your backend should call LeeTec.

## Official documentation

- [LeeTec developer documentation](https://leetec.online/docs)
- [LeeTec API reference](https://leetec.online/api-reference)
- [Create a LeeTec workspace](https://leetec.online/login?mode=register)
