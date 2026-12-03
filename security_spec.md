# Firestore Security Specification — Business Empire Cloud Saves

## 1. Data Invariants

1. **Strict Ownership Isolation**: Every `/empires/{userId}` document belongs exclusively to the verified Firebase Auth user whose `request.auth.uid` matches both `{userId}` and `resource.data.ownerId`.
2. **Email Verification Required**: Only signed-in users with `request.auth.token.email_verified == true` may read, create, update, or delete their own empire save.
3. **Zero Query Scraping (`allow list: if false`)**: Collection-wide `list` queries on `/empires` are unconditionally denied; clients always address `/empires/{uid}` directly by authenticated `uid`.
4. **No PII in Firestore**: Email addresses, phone numbers, and auth metadata are never persisted into `/empires/{userId}`.
5. **Anti-Update-Gap & Strict Schema Keys**: Every `create` and `update` must pass `isValidEmpireSave(incoming(), userId)` enforcing exact top-level `hasAll` + `hasOnly` key allowlists, positive/non-negative numeric bounds, and `gameState` native map validation.
6. **Temporal Integrity & Immutability**: `createdAt` must equal `request.time` on `create` and remain equal to `existing().createdAt` on `update`; `updatedAt` must equal `request.time` on both `create` and `update`; `ownerId` is immutable.
7. **Path Hardening**: `{userId}` must match `^[a-zA-Z0-9_-]+$` with length `1..128`.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target / Condition | Malicious Payload / Operation | Expected Result |
|---|--------------|--------------------|-------------------------------|-----------------|
| 1 | Cross-User Read | `uid = "userA"`, `get /empires/userB` | Authenticated `userA` attempts to read `userB`'s empire save | `PERMISSION_DENIED` |
| 2 | Cross-User Create Spoof | `uid = "userA"`, `create /empires/userA` | `{ ownerId: "userB", ... }` (spoofed `ownerId`) | `PERMISSION_DENIED` |
| 3 | Unverified Email Bypass | `email_verified: false` | Authenticated user without verified email attempts `create` | `PERMISSION_DENIED` |
| 4 | Collection Scraping (`list`) | `uid = "userA"`, `list /empires` | Client attempts `getDocs(collection(db, "empires"))` | `PERMISSION_DENIED` |
| 5 | Shadow / Ghost Field Injection | `create /empires/userA` | Valid fields plus extra `isAdmin: true` ghost key | `PERMISSION_DENIED` |
| 6 | Client-Forged Timestamps | `create /empires/userA` | Valid fields with `createdAt: Timestamp(1999-01-01)` instead of `request.time` | `PERMISSION_DENIED` |
| 7 | `createdAt` Tampering on Update | `update /empires/userA` | Changes `createdAt` to `request.time` during update | `PERMISSION_DENIED` |
| 8 | `ownerId` Reassignment on Update | `update /empires/userA` | Updates `ownerId` to `"userB"` | `PERMISSION_DENIED` |
| 9 | Negative / Corrupt Economy Values | `create /empires/userA` | `{ money: -5000, netWorth: -10, ... }` | `PERMISSION_DENIED` |
| 10 | JSON String Injection Instead of Native Map | `create /empires/userA` | `{ gameState: "{\"money\":999}" }` (string instead of map) | `PERMISSION_DENIED` |
| 11 | Oversized Path ID Poisoning | `create /empires/<200 chars>` or `bad$id` | Path variable fails `isValidId()` regex or length `<= 128` | `PERMISSION_DENIED` |
| 12 | `empireLevel` / `saveVersion` Out-of-Bounds | `update /empires/userA` | `{ empireLevel: 0, saveVersion: 999, ... }` | `PERMISSION_DENIED` |
