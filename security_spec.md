# Nox Store Firestore Security Specification

## 1. Data Invariants

1. **Public Read-Only Storefront**: Only documents in `/apps/{appId}` with `published == true` are publicly readable/listable; unpublished drafts are restricted to verified admins.
2. **Owner/Admin Write Authority**: Only a verified administrator (`request.auth.token.email_verified == true` and bootstrapped owner email `sibanban55@gmail.com` or trusted `/admins/{uid}` entry) can create, edit metadata, or delete `/apps/{appId}` documents.
3. **Immutable Provenance & Strict Server Timestamps**: `createdBy` and `createdAt` are immutable after document creation. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
4. **Master Gate Relational Sync for Ratings**: A rating document under `/apps/{appId}/ratings/{ratingUserId}` can only be created or updated by a verified user whose `request.auth.uid == ratingUserId`, referencing an existing published parent `/apps/{appId}` document.
5. **Atomicity for Rating Aggregates**: Verified users updating `ratingTotal`, `ratingVotes`, and `ratingAvg` on `/apps/{appId}` must atomically write their `/apps/{appId}/ratings/{uid}` document (`existsAfter`) in the same batch and may only touch aggregate rating keys + `updatedAt`.
6. **Zero PII Exposure**: No email addresses, phone numbers, or private user fields are stored in `/apps` or `/apps/{appId}/ratings`.

## 2. The Dirty Dozen Adversarial Payloads

1. **Unauthenticated App Creation**: Anonymous client attempts `create` on `/apps/malicious-app` -> MUST return `PERMISSION_DENIED`.
2. **Non-Admin App Creation**: Verified non-admin user attempts `create` on `/apps/fake-app` -> MUST return `PERMISSION_DENIED`.
3. **Unverified Admin Email Spoof**: Token with `email: "sibanban55@gmail.com"` and `email_verified: false` attempts `create` on `/apps/spoof` -> MUST return `PERMISSION_DENIED`.
4. **Shadow Field Injection (Create)**: Admin attempts `create` on `/apps/good-app` with extra ghost key `"isFeatured": true` -> MUST return `PERMISSION_DENIED`.
5. **Shadow Field Injection (Update)**: Admin attempts `update` on `/apps/good-app` adding `"secretFlag": 1` -> MUST return `PERMISSION_DENIED`.
6. **ID Poisoning**: Admin attempts `create` with a 200-char or invalid-character `appId` (`../bad/id`) -> MUST return `PERMISSION_DENIED`.
7. **Value Poisoning (Oversized String)**: Admin attempts `create` with `name` of 500 characters or `description` of 1000 characters -> MUST return `PERMISSION_DENIED`.
8. **Immutable Field Tampering**: Admin attempts `update` modifying `createdBy` or `createdAt` -> MUST return `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Admin attempts `create` with client-supplied `createdAt` instead of `request.time` -> MUST return `PERMISSION_DENIED`.
10. **Download Count Manipulation**: Verified user attempts `update` setting `downloadCount` to `+1000` instead of `existing().downloadCount + 1` -> MUST return `PERMISSION_DENIED`.
11. **Orphan Rating Injection**: Verified user attempts `create` on `/apps/nonexistent/ratings/{uid}` -> MUST return `PERMISSION_DENIED`.
12. **Self-Assigned Admin Escalation**: Non-admin verified user attempts `create` on `/admins/{uid}` with `role: "admin"` -> MUST return `PERMISSION_DENIED`.
