# AquaVision AI — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default Deny**: All unspecified Firestore paths are denied by default (`match /{document=**}`).
2. **Verified Owner Isolation**: Every document in `/users/{userId}`, `/species/{speciesId}`, `/analyses/{analysisId}`, `/alerts/{alertId}`, and `/settings/{userId}` can only be read or mutated by the authenticated, email-verified owner (`request.auth.uid == ownerId` or `userId`).
3. **Referential Integrity**: A `DiseaseAlert` cannot be created unless its referenced `/analyses/{analysisId}` document exists and belongs to the same `request.auth.uid`.
4. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create/update where present.
5. **Terminal Alert Locking**: Once an alert reaches `status == 'Kapatıldı'`, further client updates are denied.
6. **Strict Bounds & Anti-Shadow-Fields**: Every collection enforces `keys().hasAll(...)` and `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` per named action on update, `.size()` limits on every string and list, and `isValidId()` on single-document operations.
7. **Secure List Queries**: Every `allow list` rule evaluates `resource.data.ownerId == request.auth.uid` so unauthorized queries are rejected server-side.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/Write** on `/analyses/a1` -> DENIED.
2. **Unverified Email Write** (`email_verified: false`) on `/species/s1` -> DENIED.
3. **Cross-Tenant Identity Spoofing** (`ownerId: 'victim-uid'` while authenticated as `'attacker-uid'`) -> DENIED.
4. **Shadow Field Injection** (extra field `isAdmin: true` on `/users/{uid}` or `/analyses/a1`) -> DENIED.
5. **ID Poisoning** (document ID with spaces or >128 chars `/species/bad id!...`) -> DENIED.
6. **Orphaned Alert Creation** (`/alerts/al1` pointing to non-existent or another user's `analysisId`) -> DENIED.
7. **Timestamp Forgery** (`createdAt` set to past date instead of `request.time`) -> DENIED.
8. **Immutable Field Mutation** (changing `ownerId` or `createdAt` on `/species/s1` update) -> DENIED.
9. **Terminal State Bypass** (modifying an alert whose existing `status == 'Kapatıldı'`) -> DENIED.
10. **Value Poisoning on Update** (setting `status` on `/alerts/al1` to an invalid string `'hacked'` or boolean) -> DENIED.
11. **Oversized Array / String DoW Attack** (`aiSummary` > 2500 chars or `detections` > 100 items) -> DENIED.
12. **PII Blanket Read** (authenticated user B reading `/users/userA`) -> DENIED.
