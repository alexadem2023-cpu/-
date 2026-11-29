# Security Specification — إدارة المقهى (Cafe Manager)

## 1. Data Invariants
1. **No Self-Registration After Bootstrap**: Once `/system/bootstrap` exists, no unauthenticated or non-admin user can create a `/users/{uid}` or `/admins/{uid}` document.
2. **Immutable Roles & Identity**: No user (not even an admin via client update) can mutate `role`, `uid`, `cafeId`, `createdAt`, or `createdBy` on `/users/{userId}`.
3. **Suspended Account Lockout**: Any user with `status == 'suspended'` is denied all Firestore reads (except reading their own `/users/{uid}` status so the client can detect suspension and sign them out) and all Firestore writes.
4. **PII Isolation**: Worker `phone` and `monthlySalary` in `/users/{userId}` are readable only by the owner (`request.auth.uid == userId`) or an active `admin`. Workers cannot list `/users`.
5. **Immutable Audit Trail**: `/auditLog/{logId}` entries can only be created by an active `admin` (or during atomic initial bootstrap) with `performedByUid == request.auth.uid` and `createdAt == request.time`. Updates and deletes are unconditionally denied.
6. **Referential Shift Integrity**: Assigning a non-empty `shiftId` on `/users/{userId}` requires `/shifts/{shiftId}` to exist.
7. **Multi-Tenant Tagging**: Every document in every collection enforces `cafeId == 'cafe_main'` (matching `^[a-zA-Z0-9_\-]+$`, max 64 chars).

## 2. Dirty Dozen Adversarial Payloads (Must All Be Rejected with PERMISSION_DENIED)
1. **Self-Admin Escalation on Create**: Worker attempts `setDoc('/users/worker1', { role: 'admin', ... })` after bootstrap -> DENIED.
2. **Self-Role Escalation on Update**: Worker attempts `updateDoc('/users/worker1', { role: 'admin' })` -> DENIED.
3. **Self-Status Reactivation**: Suspended worker attempts `updateDoc('/users/worker1', { status: 'active' })` -> DENIED.
4. **Shadow/Ghost Field Injection**: Admin or worker includes `{ isSuperAdmin: true }` in `/users/worker1` -> DENIED (`hasOnly` check).
5. **Cross-User PII Read**: Worker1 attempts `getDoc('/users/worker2')` or `getDocs('/users')` -> DENIED.
6. **Admin Marker Spoofing**: Worker attempts `setDoc('/admins/worker1', { uid: 'worker1', ... })` -> DENIED.
7. **Bootstrap Replay Attack**: Attacker attempts `setDoc('/system/bootstrap', ...)` or `setDoc('/admins/attacker', ...)` after cafe is initialized -> DENIED (`isNotBootstrapped()`).
8. **Audit Log Tampering**: Admin or worker attempts `updateDoc('/auditLog/log1', ...)` or `deleteDoc('/auditLog/log1')` -> DENIED.
9. **Audit Log Impersonation**: Admin1 creates `/auditLog/log2` with `performedByUid: 'otherAdmin'` -> DENIED (`performedByUid == request.auth.uid`).
10. **ID Poisoning / Resource Exhaustion**: Attacker writes document with 500-char ID or 10KB `fullName` -> DENIED (`isValidId` + `.size()` limits).
11. **Backdated Timestamp Spoofing**: Admin creates `/auditLog/log3` with `createdAt: Timestamp(2020-01-01)` instead of `request.time` -> DENIED (`createdAt == request.time`).
12. **Orphaned Shift Reference**: Admin creates worker with `shiftId: 'non_existent_shift'` -> DENIED (`exists(/shifts/...)`).
