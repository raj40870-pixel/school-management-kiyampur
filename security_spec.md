# Security Specification — GSSSS Kiyampur Smart School Portal

## 1. Data Invariants
1. **Zero Self-Assigned Privilege**: A newly authenticated user can only create `/users/{uid}` with `role == 'pending'`, UNLESS a matching `/role_invites/{email}` document created by the Principal/Admin explicitly grants `'teacher' | 'student' | 'principal'`.
2. **PII Isolation**: Student PII (`FatherName`, `DOB`, `ContactNo`, `Address`) and Staff PII (`mobile`, `email`) are stored in `/students` and `/teachers` and are strictly blocked from unauthenticated reads and cross-student queries. Public views only access `/public_faculty`, `/notices`, and `/school_meta`.
3. **Referential Integrity for Marks & Attendance**: An `/exam_results/{resultId}` or `/attendance_records/{recordId}` document can only be created/updated by a verified Teacher or Principal, and its `studentId` must exist in `/students/{studentId}`.
4. **Published-Only Student Result Visibility**: Students can only read `/exam_results` matching their own `schoolId` AND where `isPublished == true`.
5. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time`.

## 2. "Dirty Dozen" Attack Payloads (Must Return PERMISSION_DENIED)
1. **Self-Admin Escalation**: `create /users/{uid}` with `role: 'principal'` without an invite.
2. **Unverified Email Write**: Any write with `request.auth.token.email_verified == false`.
3. **Cross-Student Marks Read**: Student A (`schoolId: '12157106'`) reading `/exam_results/12157246_final_2025_26`.
4. **Unpublished Draft Marks Read**: Student reading their own `/exam_results` when `isPublished == false`.
5. **Blanket Student List Scrape**: Student querying `/students` without `where('linkedUid', '==', uid)`.
6. **Student Modifying Marks**: Student attempting `update /exam_results/{id}` to raise `totalObtained`.
7. **Shadow Field Injection**: Teacher creating `/exam_results` with extra ghost field `isAdminApproved: true`.
8. **Orphaned Result Creation**: Teacher creating `/exam_results` for non-existent `studentId: '99999999'`.
9. **ID Poisoning**: Creating `/notices/{1500_char_id}` exceeding 128 chars or containing invalid characters.
10. **Immutable Owner Tamper**: Updating `/notices/{id}` while changing `authorUid` or `createdAt`.
11. **Client Timestamp Forgery**: Creating `/notices/{id}` with a backdated `createdAt` instead of `serverTimestamp()`.
12. **Unbounded Subjects Array**: Creating `/exam_results/{id}` with `subjects` length > 12 or `subjects[0]` not a valid subject map.
