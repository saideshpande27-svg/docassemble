# CivicDraft India Firestore Security Specification

## 1. Data Invariants

1. **Strict PII Isolation (`/users/{userId}`)**: Applicant profiles store email, mobile number, State/UT, district, and applicant category. Only the authenticated verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) may read or write their profile. Listing `/users` is denied.
2. **Packet Ownership & State Integrity (`/packets/{packetId}`)**: A document packet can only be created with `ownerId == request.auth.uid`, `status in ['checklist_ready', 'arranged']`, bounded metadata arrays (`requiredDocs <= 20`, `arrangedFiles <= 15`, `excludedFiles <= 15`), and server timestamps (`createdAt == request.time`, `updatedAt == request.time`). Raw document images/PDFs are never stored in Firestore.
3. **Terminal State Locking**: Once a packet reaches `status == 'submitted'`, further client updates or deletes are blocked.
4. **Path Hardening & Schema Strictness**: Every ID matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every string enforces explicit `.size()` bounds, and shadow fields are blocked via `hasOnly()`.
