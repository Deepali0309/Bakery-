# Security Specification — Flour & Ledger

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every bakery document (`/bakeries/{ownerId}`) and every subcollection document (`transactions`, `budgets`, `recurring`) belongs solely to `ownerId == request.auth.uid`. Cross-user reads, lists, creates, updates, and deletes are strictly forbidden.
2. **Master Gate Relational Sync**: A transaction, budget, or recurring item cannot be created unless its parent `/bakeries/{ownerId}` document exists (or is created atomically in the same batch via `existsAfter`).
3. **Verified Identity Writes**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
4. **Strict Payload Boundaries & Zero Shadow Fields**: Every write calls a standalone `isValid[Entity]` helper enforcing `keys().hasAll(...)`, `keys().hasOnly(...)`, type checks, numeric bounds (`amount > 0 && amount <= 10000000`), and string length limits matching `firebase-blueprint.json`.
5. **Immutable Audit Fields & Server Timestamps**: `ownerId` and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
6. **Zero PII Storage**: No email addresses, phone numbers, or street addresses are persisted in Firestore documents.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Owner Transaction Read**: User B attempts `get` on `/bakeries/userA/transactions/tx_1`. Expected: `PERMISSION_DENIED`.
2. **Cross-Owner List Scraping**: User B runs `list` on `/bakeries/userA/transactions`. Expected: `PERMISSION_DENIED`.
3. **Identity Spoofing on Create**: User A writes a transaction under `/bakeries/userA/transactions/tx_2` with `ownerId: "userB"`. Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection**: User A creates a transaction with an extra field `isApproved: true`. Expected: `PERMISSION_DENIED`.
5. **Owner Mutation on Update**: User A updates `ownerId` on an existing transaction. Expected: `PERMISSION_DENIED`.
6. **Negative or Zero Amount**: User A creates a transaction with `amount: -45.00` or `amount: 0`. Expected: `PERMISSION_DENIED`.
7. **Resource Poisoning ID**: User A creates a document with a 200-char or special-character document ID. Expected: `PERMISSION_DENIED`.
8. **Oversized Notes String**: User A creates a transaction with `notes` containing 1,000 characters (limit is 300). Expected: `PERMISSION_DENIED`.
9. **Client-Forged Timestamp**: User A creates a transaction with `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
10. **Unverified Email Write**: A token with `email_verified: false` attempts to create a bakery profile. Expected: `PERMISSION_DENIED`.
11. **Invalid Enum Poisoning**: User A submits `paymentMethod: "Crypto"` or `type: "transfer"`. Expected: `PERMISSION_DENIED`.
12. **Malformed Date String**: User A submits `date: "12/28/2026"` instead of `YYYY-MM-DD`. Expected: `PERMISSION_DENIED`.
