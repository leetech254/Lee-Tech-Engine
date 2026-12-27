"""Small standard-library LeeTec Engine client.

Keep the API key on the server. This module does not fulfil orders; callers must
check the status response and reconcile it before fulfilment.
"""
import json
import os
import urllib.error
import urllib.parse
import urllib.request


def normalize_phone_number(value):
    digits = "".join(ch for ch in str(value) if ch.isdigit())
    if len(digits) == 10 and digits.startswith(("07", "01")):
        return "254" + digits[1:]
    if len(digits) == 12 and digits.startswith(("2547", "2541")):
        return digits
    raise ValueError("phone_number must be 07XXXXXXXX, 01XXXXXXXX, 2547XXXXXXXX, or 2541XXXXXXXX")


class LeeTecApiError(RuntimeError):
    def __init__(self, status, body):
        self.status = status
        self.body = body
        self.code = body.get("code") if isinstance(body, dict) else None
        super().__init__(f"LeeTec request failed with HTTP {status}")


class LeeTecClient:
    def __init__(self, api_key=None, base_url=None):
        self.api_key = api_key or os.environ["LEETEC_API_KEY"]
        self.base_url = (base_url or os.getenv("LEETEC_BASE_URL", "https://leetec.online")).rstrip("/")

    def _request(self, path, method="GET", payload=None):
        data = None if payload is None else json.dumps(payload).encode()
        headers = {"Authorization": f"Bearer {self.api_key}", "Accept": "application/json"}
        if data is not None:
            headers["Content-Type"] = "application/json"
        request = urllib.request.Request(self.base_url + path, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                raw = response.read().decode()
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as error:
            raw = error.read().decode()
            try: body = json.loads(raw)
            except json.JSONDecodeError: body = raw
            raise LeeTecApiError(error.code, body) from error

    def create_stk_push(self, phone_number, amount, account_reference, request_id):
        if not isinstance(amount, int) or amount <= 0:
            raise ValueError("amount must be a positive whole-KES integer")
        phone_number = normalize_phone_number(phone_number)
        payload = {"phoneNumber": phone_number, "amount": amount, "accountReference": account_reference, "requestId": request_id}
        return self._request("/api/v1/stkpush", "POST", payload)

    def get_transaction_status(self, request_id):
        query = urllib.parse.urlencode({"requestId": request_id})
        return self._request("/api/v1/transactions/status?" + query)

    def list_transactions(self):
        return self._request("/api/v1/transactions")
