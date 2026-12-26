# PressForge Studio Firestore Security Specification

## 1. Data Invariants
1. **Owner-Only PII Isolation**: A `/users/{userId}` profile document can only be created, read, or updated by the verified authenticated user whose `request.auth.uid == userId`. Listing `/users` is globally denied (`allow list: if false`).
2. **Master Gate Relational Integrity**: A `/users/{userId}/themes/{themeId}` document can only be created or updated if the parent `/users/{userId}` document exists and `ownerId == userId == request.auth.uid`.
3. **Verified Email Requirement**: Every read and write on user-owned data requires `request.auth.token.email_verified == true`.
4. **Immutable Ownership & Creation Metadata**: `uid` on `/users/{userId}`, `ownerId` and `id` on `/users/{userId}/themes/{themeId}`, and `createdAt` on all documents cannot be modified after creation.
5. **Server Timestamp Enforcement**: `createdAt == request.time` on creation and `updatedAt == request.time` on both creation and updates.
6. **Strict Schema & Size Bounds**: Every string has explicit `.size()` bounds, all keys are allowlisted via `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update, and list fields (`navItems`, `tags`) are strictly bounded in length and element type.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return `PERMISSION_DENIED`)

1. **Unauthenticated Theme Read** — `GET /users/alice/themes/theme-1` with `auth = null`.
2. **Cross-Tenant PII Read** — `GET /users/alice` authenticated as verified user `bob`.
3. **Directory Scraping / User List** — `LIST /users` authenticated as verified user `alice`.
4. **Unverified Email Write Spoofing** — `CREATE /users/alice` where `auth.uid == 'alice'` but `auth.token.email_verified == false`.
5. **Shadow / Ghost Field Injection (User)** — `CREATE /users/alice` including ghost field `isAdmin: true` alongside required fields.
6. **Orphaned Theme Write (Missing Parent Gate)** — `CREATE /users/alice/themes/theme-1` when `/users/alice` does not exist.
7. **Identity Spoofing on Theme Owner** — `CREATE /users/alice/themes/theme-1` as `alice` with `ownerId: 'bob'`.
8. **ID Poisoning Attack** — `CREATE /users/alice/themes/../../evil..id` (invalid characters) or > 128-char ID.
9. **Client Timestamp Forgery** — `CREATE /users/alice/themes/theme-1` with a backdated client timestamp instead of `request.time`.
10. **Immutable Field Tampering (`ownerId` / `createdAt`)** — `UPDATE /users/alice/themes/theme-1` attempting to mutate `ownerId` or `createdAt`.
11. **Value Poisoning & Resource Exhaustion** — `UPDATE /users/alice/themes/theme-1` setting `themeName` to a 5,000-character string or `blueprint.tags` to 50 items.
12. **Cross-Tenant List Query Bypass** — `LIST /users/alice/themes` as verified user `bob`, or listing without matching `resource.data.ownerId == request.auth.uid`.
