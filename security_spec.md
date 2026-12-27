# Kano Run — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Default Deny**: Every unmatched path is denied read and write access.
2. **One-Time Counter Atomicity**: `stats/global.totalPlayers` can only increment by `+1` on a signed-in, email-verified user's **initial** registration, and only when `/players/{uid}` does not yet exist before the batch and `existsAfter(/players/{uid})` is true after the batch.
3. **Zero PII on Public Paths**: `stats/global` and `leaderboard/{entryId}` contain zero email addresses, phone numbers, street addresses, or auth tokens.
4. **Owner Isolation**: `users/{userId}` and `players/{playerId}` are readable only by `request.auth.uid == userId` / `playerId`.
5. **Immutable Ownership & Timestamps**: `uid` and `createdAt` cannot change after creation. `createdAt == request.time` on create; `updatedAt == request.time` on update.
6. **Strict Bounds & Anti-Shadow Keys**: Every string has `.size()` caps, every list has `.size() <= 50` and element-type guards, every create enforces `hasAll` + `hasOnly`, and every update enforces `affectedKeys().hasOnly(...)` inside the `isValid[Entity](incoming())` gate.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated counter bump**: `UPDATE /stats/global { totalPlayers: 999, updatedAt: now }` without auth -> `PERMISSION_DENIED`.
2. **Counter inflation (+100)**: Verified user tries `UPDATE /stats/global { totalPlayers: existing + 100 }` -> `PERMISSION_DENIED`.
3. **Double registration**: Already-registered user tries `CREATE /players/{uid}` again or increments `totalPlayers` without new sentinel -> `PERMISSION_DENIED`.
4. **Spoofed UID on registration**: User A creates `/players/userB` -> `PERMISSION_DENIED`.
5. **Cross-user private save read**: User A calls `GET /users/userB` -> `PERMISSION_DENIED`.
6. **Shadow/ghost field on user save**: `CREATE /users/{uid}` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
7. **Unverified email write**: Signed-in user with `email_verified: false` writes `/leaderboard/{uid}` -> `PERMISSION_DENIED`.
8. **Spoofed leaderboard entry**: User A writes `/leaderboard/userB` with `uid: 'userB'` -> `PERMISSION_DENIED`.
9. **Invalid tribe enum**: `CREATE /leaderboard/{uid}` with `tribe: 'Martian'` -> `PERMISSION_DENIED`.
10. **Denial-of-wallet string poisoning**: `playerName` of 5,000 chars on `/leaderboard/{uid}` -> `PERMISSION_DENIED`.
11. **Timestamp spoofing**: `CREATE /leaderboard/{uid}` with client-supplied past `createdAt` -> `PERMISSION_DENIED`.
12. **Unbounded array / score tampering**: `claimedAchievements` with 200 entries or negative `bestScore: -50` -> `PERMISSION_DENIED`.
