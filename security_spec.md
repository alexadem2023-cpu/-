# Security Specification — إدارة المقهى (Cafe Manager — Multi-Tenant)

## 1. Data & Multi-Tenant Invariants
1. **No Self-Registration After Bootstrap**: Once `/system/bootstrap` exists, no unauthenticated or non-owner/non-admin user can create a `/users/{uid}` or `/admins/{uid}` document.
2. **Immutable Roles & Tenant Ownership**: No user (not even an admin via client update) can mutate `role`, `uid`, `cafeId`, `createdAt`, or `createdBy` on `/users/{userId}`. Every document in every tenant-scoped collection carries a valid `cafeId` (`^[a-zA-Z0-9_\-]+$`, max 64 chars) matching the caller's `/users/{uid}.cafeId`.
3. **Strict Cross-Tenant Isolation (`cafeId`)**:
   - An active `admin` or `worker` of Café A can ONLY read, list, create, update, or delete operational documents whose `cafeId == caller.cafeId`.
   - All client `list` queries include `where('cafeId', '==', cafeId)` and Security Rules enforce `resource.data.cafeId == get(/users/$(request.auth.uid)).data.cafeId` using constant `request.auth.uid`-based document paths (Static Query Analyzer safe).
   - Cross-collection references (`orders -> products`, `stockMovements -> orders`, `counters -> orders`, `dailySummaries -> orders`, `cancelRequests -> orders`, `users -> shifts`, `products -> categories/inventory`, `expenses/recurringExpenses -> expenseCategories`, `attendance -> shifts/cafeSettings/users`, `attendanceLocks -> attendance`, `advances/payroll -> users`, `shiftClosings -> shifts`) strictly verify matching `cafeId`.
4. **Owner Isolation & Non-Operational Boundary**:
   - `/owners/{uid}` is writable ONLY via Firebase Console (`allow create, update, delete: if false; allow list: if false; allow get: if request.auth.uid == uid`).
   - Platform `owner` may `get`/`list` `/cafes`, `/cafeCodes`, `/admins`, and admin-role `/users` (`role == 'admin'`), and may create/update cafés, `/cafeCodes`, initial café admin markers (`/admins`, `/users`, `/cafeSettings`), and platform cafe audit entries (`CREATE_CAFE`, `UPDATE_CAFE`, `TOGGLE_CAFE_STATUS`).
   - `owner` does **NOT** receive automatic read or write access to any operational café data (`orders`, `cancelRequests`, `attendance`, `attendanceLocks`, `advances`, `advanceRequests`, `payroll`, `expenseCategories`, `expenses`, `recurringExpenses`, `inventory`, `stockMovements`, `products`, `categories`, `shifts`, `cafeSettings`, `counters`, `dailySummaries`, `shiftClosings`, `notifications`, worker PII in `/users`, or operational `/auditLog` entries) unless that same UID is explicitly an active `admin` of that specific café.
5. **Suspended Account & Suspended Café Lockout**:
   - Any user with `status == 'suspended'` OR whose café `/cafes/{cafeId}.status == 'suspended'` is denied all operational Firestore reads/writes and Storage receipt access.
   - Suspended users/cafés retain `get` access ONLY to their own `/users/{uid}` and `/cafes/{cafeId}` so the client can detect suspension and sign them out cleanly.
   - Café 1 (`cafe_main`) backwards compatibility: if existing `cafes/cafe_main` does not yet have a `status` field before backfill, `!('status' in cafe.data)` is treated as `active`.
6. **Public Pre-Login Café Code Lookup (`/cafeCodes/{cafeCode}`)**:
   - Supports unauthenticated `get` on exact valid `cafeCode` (`^[a-z0-9-]{2,40}$`) so login can resolve `cafeId` and `isLegacyEmail` (`@cafe.local` for Café 1 vs `@<cafeCode>.cafe.local` for new cafés). Listing `/cafeCodes` is restricted to `owner`.
7. **PII Isolation**: Worker `phone` and `monthlySalary` in `/users/{userId}` are readable only by the user themselves (`request.auth.uid == userId`) or an active `admin` of the **same `cafeId`**. Workers cannot list `/users`, and `owner` cannot read/list worker documents (`role == 'worker'`).
8. **Immutable Audit Trail**: `/auditLog/{logId}` entries require `performedByUid == request.auth.uid`, `createdAt == request.time`, and valid tenant `cafeId` (matching caller's `cafeId`, or `CREATE_CAFE`/`UPDATE_CAFE`/`TOGGLE_CAFE_STATUS` when written by `owner`). Updates and deletes are unconditionally denied.
9. **Firebase Storage Isolation (`/receipts/{cafeId}/{allPaths=**}`)**: Only active admins belonging to `cafeId` (whose café is active) may read or upload receipt images (`image/*`, `< 2 MB`).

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
12. **Orphaned / Cross-Cafe Reference**: Admin of Café 1 creates worker/order/attendance referencing `shiftId`/`productId`/`orderId` belonging to Café 2 -> DENIED (tenant `cafeId` mismatch).
13. **Owner Privilege Escalation**: Attacker attempts `setDoc('/owners/attacker', { uid: 'attacker', createdAt: serverTimestamp() })` -> DENIED (`/owners` writes unconditionally disabled).
14. **Cross-Tenant Admin Read/Write**: Admin of Café 1 attempts `getDocs(query(orders, where('cafeId', '==', 'cafe_2')))` or `setDoc('/orders/x', { cafeId: 'cafe_2', ... })` -> DENIED.
15. **Owner Operational Snooping**: Non-admin Owner attempts `getDocs(collection(db, 'orders'))` or `getDoc('/payroll/w1_2026-12')` -> DENIED.
16. **Suspended Café Operation**: Admin or worker of suspended Café 2 attempts order creation, check-in, or report query -> DENIED.

## 3. Multi-Tenant Isolation Test Matrix
| Test Case | Actor | Target Path / Operation | Expected Result |
| --- | --- | --- | --- |
| MT-01 | Café 1 Admin | `list/get/write` on Café 1 `orders`, `products`, `users`, `payroll`, `expenses` | ALLOWED (legacy `@cafe.local` & `cafe_main` intact) |
| MT-02 | Café 1 Admin | `getDoc` / `list` (`where('cafeId','==','cafe_2')`) on Café 2 `orders`, `users`, `inventory`, `expenses`, `payroll` | PERMISSION_DENIED |
| MT-03 | Café 1 Admin | `create`/`update`/`delete` doc with `cafeId: 'cafe_2'` or cross-referencing Café 2 `productId`/`shiftId`/`orderId` | PERMISSION_DENIED |
| MT-04 | Café 2 Worker | `create` `/orders` using Café 1 `productId` or `checkIn` against Café 1 `cafeSettings` | PERMISSION_DENIED |
| MT-05 | Owner (non-admin in Café 2) | `list/get` `/cafes`, `/cafeCodes`, `/admins`, `/users (where role=='admin')`; `create/update` Café 2 | ALLOWED |
| MT-06 | Owner (non-admin in Café 2) | `get`/`list`/`write` Café 2 `orders`, `attendance`, `payroll`, `expenses`, `inventory`, or worker `/users` | PERMISSION_DENIED |
| MT-07 | Owner (also Admin of Café 1) | `list/get` Café 1 `orders` & `expenses` with `where('cafeId','==','cafe_main')` | ALLOWED (via active Café 1 admin membership) |
| MT-08 | Café 2 Admin/Worker (Café suspended) | `get` own `/users/{uid}` & `/cafes/cafe_2` | ALLOWED (enables clean logout UX) |
| MT-09 | Café 2 Admin/Worker (Café suspended) | Any operational read/write (`orders`, `attendance`, `products`, `cafeSettings`, `receipts`) | PERMISSION_DENIED |
| MT-10 | Unauthenticated Client | `get` `/cafeCodes/{validCode}` | ALLOWED; `list` `/cafeCodes` -> PERMISSION_DENIED |
| MT-11 | Any Client | `create`/`update`/`delete` `/owners/{uid}` | PERMISSION_DENIED |
| MT-12 | Café 1 Admin | Upload/read `/receipts/cafe_2/img.jpg` in Storage | PERMISSION_DENIED |
