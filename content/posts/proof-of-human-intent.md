---
title: "Proof of Human Intent"
date: 2026-11-13T16:57:16+09:00
draft: false
---

An agent asks me to approve a transfer. This is what I'd want to see on my phone.

> **Authorization required**
>
> Agent: Finance Assistant
>
> Action: Transfer $10,000
>
> Recipient: Example Corporation
>
> Destination account: Ending 4821
>
> Expires in: 5 minutes
>
> Approve using your passkey or YubiKey.

I tap Approve. The next request is for the same amount, to the same company, but the account ends in `4822`. What would stop the second request from going through?

An approval prompt lets me make a decision. I'd also like the receiving system to be able to check exactly which transfer I approved.

**Proof of Human Intent** is my proposal for a signed receipt tied to one action. The prompt, API and receipts here are examples.

## How it would work

The agent sends the proposed transfer, its own identity, the destination and an expiry time to an authorization service. The service shows me the details above. If I approve, it binds that approval to the exact parameters it showed me.

### A signed receipt

The platform produces a verifiable authorization receipt recording the approved action, its scope, its expiration, and the authentication method used.

### Checking the receipt

Before executing the operation, the target system checks six conditions:

1. The authorization signature
2. The approved action's cryptographic digest
3. The authorized identity and requesting agent
4. The expiration time
5. Whether the authorization has been revoked or already consumed
6. Whether the authorization covers the requested operation

If any check fails, the operation is rejected.

## Example API and receipt

To start an approval flow, an agent submits the proposed operation:

```http
POST /v1/authorizations
Content-Type: application/json
```

```json
{
  "agent_id": "finance-agent-123",
  "user_id": "user-456",
  "action": {
    "type": "bank.transfer",
    "amount": "10000.00",
    "currency": "USD",
    "recipient": "Example Corporation",
    "recipient_account": "account-4821"
  },
  "expires_in_seconds": 300
}
```

The service canonicalizes the request and creates a challenge tied to those exact transaction parameters.

The user then approves the prompt using passkeys (WebAuthn/FIDO2), hardware security keys such as YubiKey, platform authenticators backed by biometrics or device PINs, or additional factors for high-risk operations. For stronger transaction authorization, the transaction details shown to the user must match the values bound into the signed approval.

Once approved, the service issues a signed receipt:

```json
{
  "authorization_id": "auth-789",
  "subject": "user-456",
  "agent_id": "finance-agent-123",
  "action_hash": "sha256:...",
  "issued_at": "2027-03-01T10:00:00Z",
  "expires_at": "2027-03-01T10:05:00Z",
  "authentication": {
    "method": "webauthn",
    "user_verification": true
  },
  "audience": "bank-api.example",
  "nonce": "unique-request-nonce",
  "signature": "..."
}
```

Now change the last digit of the account and send the request with the same receipt. The receiving system should calculate a different digest and reject it. Send the original request twice and the second attempt should fail because the receipt has already been used.

There’s still a gap. How do I check that the details on the screen were the ones the service signed?
