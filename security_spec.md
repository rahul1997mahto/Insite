# InSite Build Security Specification

## 1. Data Invariants
1. User profiles under `/users/{userId}` are readable and writable only by the owning user (`request.auth.uid == userId`) or Admin. Clients cannot self-assign `role: 'admin'`.
2. Projects under `/projects/{projectId}` are readable only by Admin, the assigned `clientUid`, or a consultant listed in `consultantUids`. Only Admin can create, modify, or delete projects.
3. Project subcollections (`activities`, `updates`, `estimates`, `payments`, `tickets`, `documents`, `scheduleEvents`) inherit access from `/projects/{projectId}` via `get()` (Master Gate).
4. Consultants are strictly read-only on project data and Gantt activities; they can ONLY create comments under `/projects/{projectId}/activities/{activityId}/comments/{commentId}` with `authorRole == 'consultant'` and `authorUid == request.auth.uid`.
5. Clients can approve/reject/request revision on `/estimates/{estimateId}` (updating only `status`, `clientComment`, `updatedAt`), upload payment screenshots on `/payments/{paymentId}` (updating only `screenshotUrl`, `status`, `updatedAt` when transitioning to `'Submitted'`), create support tickets and ticket messages, and submit leads under `/leads/{leadId}` with `clientUid == request.auth.uid`.
6. Rate list (`/rateList/{rateId}`) is accessible only to Admin.
7. All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), all strings enforce `.size()`, arrays are strictly bounded, and `createdAt`/`updatedAt` timestamps use `request.time`.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read on `/projects/proj-1`**: `auth = null` -> DENIED.
2. **Self-assigned Admin role on `/users/{uid}` create**: `{ uid, name: "Attacker", role: "admin", createdAt: request.time, updatedAt: request.time }` -> DENIED.
3. **Shadow field injection on `/leads/{leadId}` create**: valid lead + `{ isVerified: true }` -> DENIED by `hasOnly(...)`.
4. **Email Spoofing Admin check**: `auth.token.email = "rahul1997mahto@gmail.com"`, `email_verified = false` -> DENIED.
5. **PII Blanket read on `/users/{otherUid}`**: authenticated non-admin reading another user's profile -> DENIED.
6. **Blanket list query scraping `/projects`**: client querying `/projects` without `where('clientUid', '==', uid)` -> DENIED.
7. **Consultant editing Gantt activity progress**: consultant updating `/projects/{id}/activities/{actId}` -> DENIED.
8. **Consultant spoofing Admin role in comment**: `{ authorUid: uid, authorRole: "admin", ... }` -> DENIED.
9. **Client tampering with Estimate totals**: client updating `grandTotal` on `/projects/{id}/estimates/{estId}` -> DENIED by `affectedKeys().hasOnly(['status', 'clientComment', 'updatedAt'])`.
10. **Client marking own Payment as Paid**: client setting `status: "Paid"` on `/payments/{payId}` -> DENIED (clients can only submit `'Submitted'`).
11. **ID Poisoning**: creating `/leads/invalid$$id!!` -> DENIED by `isValidId()`.
12. **Timestamp Forgery**: creating `/leads/{id}` with backdated client `createdAt` (`!= request.time`) -> DENIED.
