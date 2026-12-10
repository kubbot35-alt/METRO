# Security Specification — WTP Warszawa Simulator Hub Firestore

## 1. Data Invariants
1. **Default-Deny Baseline:** Every unspecified path is denied (`match /{document=**} { allow read, write: if false; }`).
2. **Verified Identity & Strict Ownership:**
   - All authenticated operations require `request.auth != null && request.auth.token.email_verified == true`.
   - `/users/{userId}` is strictly owner-only (`request.auth.uid == userId`) for `get`, `create`, `update`, and `delete`. `list` is permanently disabled (`allow list: if false`) to prevent user enumeration.
3. **PII Separation:**
   - No email address, phone number, or private profile metadata is ever written to `/leaderboard/{userId}`.
   - `/leaderboard/{userId}` is readable only by verified signed-in users via bounded queries (`request.query.limit != null && request.query.limit <= 25`), and writable strictly by the owner whose `request.auth.uid == userId`.
4. **Master Gate on Subcollections:**
   - Creating a shift log at `/users/{userId}/runs/{runId}` requires the parent profile `/users/{userId}` to exist (`exists(/databases/$(database)/documents/users/$(userId))`).
   - Shift run logs are append-only (`allow update: if false`) and bounded on list (`request.query.limit != null && request.query.limit <= 50`).
5. **Immutable Ownership & Server Timestamps:**
   - `ownerId` must equal both `userId` (path param) and `request.auth.uid`, and can never change on update.
   - `createdAt` must equal `request.time` on create and is immutable on update.
   - `updatedAt` must equal `request.time` on create and every update.
6. **Strict Schema Enforcement & Bounded Sizes:**
   - `create` enforces both `hasAll(...)` and `hasOnly(...)` against the exact allowed schema keys.
   - `update` validates the complete resulting document first, then enforces `diff(existing()).affectedKeys().hasOnly(...)` to block mutation of immutable or unexpected fields.
   - Every string enforces explicit `.size()` min/max bounds and regex patterns where applicable; every list enforces explicit `.size() <= maxItems`; every number/int enforces finite min/max range bounds.
   - `totalXp` must be consistent with `metroXp + tramsXp + busesXp` (within a bounded integrity check `totalXp == metroXp + tramsXp + busesXp`).

## 2. The Dirty Dozen — Adversarial Attack Payloads
1. **Unauthenticated Profile Read:** Anonymous client attempts `get /users/victimUid` -> MUST DENY.
2. **Unverified Email Write:** Signed-in user with `email_verified: false` attempts `create /users/uid` -> MUST DENY.
3. **Cross-User Profile Enumeration (`list`):** Signed-in user attempts `list /users` -> MUST DENY (`allow list: if false`).
4. **Cross-User Profile Overwrite (IDOR):** User A (`uidA`) attempts `update /users/uidB` -> MUST DENY.
5. **Ownership Hijacking on Update:** User A attempts to change `ownerId` from `uidA` to `uidB` on `/users/uidA` -> MUST DENY.
6. **Mass Assignment / Extra Field Injection:** User A includes `{ isAdmin: true, role: "superadmin" }` in `/users/uidA` or `/leaderboard/uidA` -> MUST DENY (`hasOnly` / `affectedKeys().hasOnly`).
7. **Timestamp Forgery / Backdating:** User A submits client-forged `createdAt` or `updatedAt` != `request.time` -> MUST DENY.
8. **XP Consistency Spoofing:** User A submits `totalXp: 9999999` while `metroXp + tramsXp + busesXp == 100` -> MUST DENY.
9. **Oversized Payload / DoS String or Array:** User A sends `driverName` with 500 chars or `surfaceLicenses` with 50 items -> MUST DENY.
10. **Unbounded Leaderboard Scraping:** Signed-in user calls `list /leaderboard` without `.limit(<= 25)` -> MUST DENY.
11. **Orphan Subcollection Creation (Bypassing Master Gate):** User A attempts `create /users/uidA/runs/run1` before `/users/uidA` exists -> MUST DENY.
12. **Tampering with Append-Only Run History:** User A attempts `update /users/uidA/runs/run1` to inflate `xpEarned` -> MUST DENY (`allow update: if false`).
