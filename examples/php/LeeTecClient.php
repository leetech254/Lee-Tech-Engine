<?php
declare(strict_types=1);

final class LeeTecApiException extends RuntimeException
{
    public function __construct(public readonly int $status, public readonly mixed $body, ?string $message = null)
    {
        parent::__construct($message ?? "LeeTec request failed with HTTP {$status}");
    }
}

final class LeeTecClient
{
    public function __construct(private readonly string $apiKey, private readonly string $baseUrl = 'https://leetec.online')
    {
        if ($apiKey === '') throw new InvalidArgumentException('API key is required');
    }

    private function request(string $path, string $method = 'GET', ?array $payload = null): mixed
    {
        $ch = curl_init(rtrim($this->baseUrl, '/') . $path);
        $headers = ['Authorization: Bearer ' . $this->apiKey, 'Accept: application/json'];
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CUSTOMREQUEST => $method, CURLOPT_HTTPHEADER => $headers, CURLOPT_TIMEOUT => 30]);
        if ($payload !== null) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload, JSON_THROW_ON_ERROR));
            curl_setopt($ch, CURLOPT_HTTPHEADER, [...$headers, 'Content-Type: application/json']);
        }
        $raw = curl_exec($ch);
        if ($raw === false) throw new RuntimeException('LeeTec network error: ' . curl_error($ch));
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        curl_close($ch);
        $body = json_decode($raw, true);
        $body = json_last_error() === JSON_ERROR_NONE ? $body : $raw;
        if ($status < 200 || $status >= 300) throw new LeeTecApiException($status, $body);
        return $body;
    }

    public function createStkPush(string $phoneNumber, int $amount, string $accountReference, string $requestId, ?string $tillId = null): mixed
    {
        if (!preg_match('/^254\d{9}$/', $phoneNumber)) throw new InvalidArgumentException('phoneNumber must use 254XXXXXXXXX format');
        if ($amount <= 0) throw new InvalidArgumentException('amount must be a positive whole-KES integer');
        $payload = compact('phoneNumber', 'amount', 'accountReference', 'requestId');
        if ($tillId !== null && $tillId !== '') $payload['tillId'] = $tillId;
        return $this->request('/api/v1/stkpush', 'POST', $payload);
    }

    public function getTransactionStatus(string $requestId): mixed
    {
        return $this->request('/api/v1/transactions/status?requestId=' . rawurlencode($requestId));
    }

    public function listTransactions(): mixed { return $this->request('/api/v1/transactions'); }
}
