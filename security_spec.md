# DemonTime Cloud Save Security Specification

## 1. Data Invariants
1. Every document at `/users/{userId}/cloudSaves/{slotId}` belongs strictly to the authenticated, email-verified user whose UID matches both `{userId}` and `data.ownerId`.
2. No PII (email, phone, address) is stored inside `cloudSaves`.
3. `ownerId` and `createdAt` are immutable after creation.
4. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
5. `saveData` is stored as native Firestore maps/lists (never `JSON.stringify`), with bounded top-level keys (`<= 50`) and bounded arrays (`unlockedHeroes`, `unlockedCreatures`, `gearBag`, `gemBag`).
6. Document IDs (`userId`, `slotId`) must pass `isValidId()` (`<= 128` chars, `^[a-zA-Z0-9_\-]+$`).
7. All `allow list` queries strictly evaluate `resource.data.ownerId == request.auth.uid`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read/write**: Request without `request.auth` on `/users/u1/cloudSaves/main`.
2. **Cross-user get**: User `u2` attempting `get` on `/users/u1/cloudSaves/main`.
3. **Cross-user list**: User `u2` attempting `list` on `/users/u1/cloudSaves`.
4. **Unverified email write**: User `u1` with `email_verified: false` writing `/users/u1/cloudSaves/main`.
5. **Identity spoofing on create**: User `u1` setting `ownerId: "u2"`.
6. **Shadow / ghost field on create**: Adding `isAdmin: true` or `extraField: "x"`.
7. **Shadow / ghost field on update**: Updating with `affectedKeys` containing `ownerId` or `hacked: true`.
8. **Immutable timestamp tamper**: Updating `createdAt` to a new timestamp or client-forged timestamp.
9. **Client-forged updatedAt**: Sending `Date.now()` instead of `serverTimestamp()`.
10. **ID poisoning**: Writing to `/users/u1/cloudSaves/<200-char-junk>` or containing `$` / `.` characters.
11. **Value poisoning / oversized summary**: Sending `slotLabel` > 60 chars, invalid `schemaVersion: 99`, or negative `essence: -100`.
12. **Unbounded array / DoW**: Submitting `gearBag` with `> 300` entries or `gemBag` with `> 400` entries.
