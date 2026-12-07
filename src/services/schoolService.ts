import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  User,
} from 'firebase/auth';
import { auth, db, getProvisionerAuth, handleFirestoreError, OperationType } from '../firebase';
import {
  AccessRequest,
  AttendanceRecord,
  AttendanceStatus,
  clampStr,
  ExamResult,
  FIELD_LIMITS,
  PublicFacultyMember,
  RoleInvite,
  sanitizeId,
  SchoolMetaStats,
  SchoolNotice,
  StudentRecord,
  SubjectMark,
  TeacherRecord,
  UserAccount,
  UserRole,
} from '../types/school';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  calculateResultSummary,
  EMPTY_SCHOOL_STATS,
  SCHOOL_INFO,
} from '../data/schoolDefaults';

let pendingActivationPromise: Promise<void> | null = null;

// ---------------------------------------------------------------------------
// Auth & User Account Resolution
// ---------------------------------------------------------------------------
export async function resolveOrCreateUserAccount(firebaseUser: User): Promise<UserAccount> {
  if (pendingActivationPromise) {
    await pendingActivationPromise.catch(() => undefined);
  }
  const uid = sanitizeId(firebaseUser.uid, 128);
  const email = clampStr(firebaseUser.email || '', FIELD_LIMITS.emailMax).toLowerCase();
  const displayName = clampStr(firebaseUser.displayName || email.split('@')[0] || 'School User', FIELD_LIMITS.nameMax);
  const userPath = `users/${uid}`;

  let existingSnap;
  try {
    existingSnap = await getDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  // Check if user is bootstrapped Principal/Admin
  const isBootstrappedPrincipal = email === BOOTSTRAPPED_ADMIN_EMAIL && firebaseUser.emailVerified;

  // Check if there is a pre-authorized invite for this email
  let invite: RoleInvite | null = null;
  if (email && !isBootstrappedPrincipal) {
    try {
      const inviteSnap = await getDoc(doc(db, 'role_invites', email));
      if (inviteSnap.exists()) {
        invite = inviteSnap.data() as RoleInvite;
      }
    } catch {
      // No invite or not readable yet; safely ignore
    }
  }

  if (!existingSnap.exists()) {
    const initialRole: UserRole = isBootstrappedPrincipal
      ? 'principal'
      : invite
        ? invite.role
        : 'pending';
    const initialSchoolId = isBootstrappedPrincipal
      ? 'PRINCIPAL'
      : invite
        ? clampStr(invite.schoolId, FIELD_LIMITS.idMax)
        : '';
    const initialClassName = isBootstrappedPrincipal
      ? 'All'
      : invite
        ? clampStr(invite.className, FIELD_LIMITS.classMax)
        : '';

    const payload = {
      uid,
      email,
      displayName: invite?.displayName ? clampStr(invite.displayName, FIELD_LIMITS.nameMax) : displayName,
      role: initialRole,
      schoolId: initialSchoolId,
      className: initialClassName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'users', uid), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, userPath);
    }

    return {
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  const existing = existingSnap.data() as UserAccount;

  // Auto-upgrade pending user if an invite was created for their email, or if bootstrapped Principal
  if (isBootstrappedPrincipal && existing.role !== 'principal') {
    try {
      await updateDoc(doc(db, 'users', uid), {
        displayName,
        role: 'principal',
        schoolId: 'PRINCIPAL',
        className: 'All',
        updatedAt: serverTimestamp(),
      });
      return { ...existing, displayName, role: 'principal', schoolId: 'PRINCIPAL', className: 'All' };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userPath);
    }
  }

  if (
    invite &&
    (existing.role !== invite.role || existing.schoolId !== invite.schoolId)
  ) {
    try {
      await updateDoc(doc(db, 'users', uid), {
        displayName: clampStr(invite.displayName || displayName, FIELD_LIMITS.nameMax),
        role: invite.role,
        schoolId: clampStr(invite.schoolId, FIELD_LIMITS.idMax),
        className: clampStr(invite.className, FIELD_LIMITS.classMax),
        updatedAt: serverTimestamp(),
      });
      return {
        ...existing,
        displayName: invite.displayName || displayName,
        role: invite.role,
        schoolId: invite.schoolId,
        className: invite.className,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userPath);
    }
  }

  return existing;
}

export async function submitAccessRequest(
  account: UserAccount,
  requestedRole: 'teacher' | 'student',
  schoolId: string,
  verificationHint: string
): Promise<void> {
  const path = `access_requests/${account.uid}`;
  const cleanSchoolId = sanitizeId(schoolId, FIELD_LIMITS.idMax);
  const cleanHint = clampStr(verificationHint, 80);

  if (!cleanSchoolId || !cleanHint) {
    throw new Error('Please enter both your School ID and verification detail.');
  }

  try {
    const existingSnap = await getDoc(doc(db, 'access_requests', account.uid));
    if (existingSnap.exists()) {
      await updateDoc(doc(db, 'access_requests', account.uid), {
        displayName: clampStr(account.displayName, FIELD_LIMITS.nameMax),
        requestedRole,
        schoolId: cleanSchoolId,
        verificationHint: cleanHint,
        status: 'pending',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'access_requests', account.uid), {
        uid: account.uid,
        email: clampStr(account.email, FIELD_LIMITS.emailMax),
        displayName: clampStr(account.displayName, FIELD_LIMITS.nameMax),
        requestedRole,
        schoolId: cleanSchoolId,
        verificationHint: cleanHint,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchMyAccessRequest(uid: string): Promise<AccessRequest | null> {
  const path = `access_requests/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'access_requests', uid));
    return snap.exists() ? (snap.data() as AccessRequest) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

// ---------------------------------------------------------------------------
// Public School Data (Notices, Public Faculty, Stats)
// ---------------------------------------------------------------------------
export async function fetchNotices(): Promise<SchoolNotice[]> {
  try {
    const q = query(collection(db, 'notices'), orderBy('createdAt', 'desc'), limit(30));
    const snap = await getDocs(q);
    if (snap.empty) return [];
    return snap.docs.map((d) => d.data() as SchoolNotice);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'notices');
  }
}

export async function fetchPublicFaculty(): Promise<PublicFacultyMember[]> {
  try {
    const q = query(collection(db, 'public_faculty'), orderBy('sno', 'asc'), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) return [];
    return snap.docs.map((d) => d.data() as PublicFacultyMember);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'public_faculty');
  }
}

export async function fetchSchoolMeta(): Promise<SchoolMetaStats> {
  try {
    const snap = await getDoc(doc(db, 'school_meta', 'stats'));
    if (!snap.exists()) return EMPTY_SCHOOL_STATS;
    return snap.data() as SchoolMetaStats;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'school_meta/stats');
  }
}

export async function checkRosterInitialized(): Promise<boolean | null> {
  try {
    const snap = await getDoc(doc(db, 'school_meta', 'stats'));
    if (!snap.exists()) return false;
    const data = snap.data() as Partial<SchoolMetaStats>;
    return Number(data.totalStudents || 0) > 0 || Number(data.totalTeachers || 0) > 0;
  } catch {
    return null;
  }
}

export async function checkPrincipalInitialized(): Promise<boolean | null> {
  try {
    const snap = await getDoc(doc(db, 'school_bootstrap', 'principal_lock'));
    return snap.exists();
  } catch {
    return null;
  }
}

export async function syncSchoolMetaFromStudents(
  students: StudentRecord[],
  teacherCount: number
): Promise<SchoolMetaStats> {
  const classBreakdown: Record<string, number> = {};
  students.forEach((s) => {
    const cls = clampStr(s.className || 'Other', FIELD_LIMITS.classMax);
    classBreakdown[cls] = (classBreakdown[cls] || 0) + 1;
  });

  const stats: SchoolMetaStats = {
    totalStudents: students.length,
    totalTeachers: teacherCount,
    classesCount: Object.keys(classBreakdown).length,
    udiseCode: SCHOOL_INFO.udiseCode,
    schoolName: 'Govt. Sen. Sec. Smart School, Kiyampur',
    classBreakdown,
  };

  try {
    await setDoc(doc(db, 'school_meta', 'stats'), {
      ...stats,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'school_meta/stats');
  }

  return stats;
}

// ---------------------------------------------------------------------------
// Notices CRUD (Principal / Teacher)
// ---------------------------------------------------------------------------
export async function saveNotice(
  input: {
    noticeId?: string;
    title: string;
    category: string;
    badge: string;
    content: string;
    dateLabel: string;
    isPinned: boolean;
  },
  actor: UserAccount
): Promise<void> {
  const isNew = !input.noticeId;
  const noticeId = sanitizeId(input.noticeId || `notice_${Date.now()}`, 64);
  const path = `notices/${noticeId}`;

  try {
    if (isNew) {
      await setDoc(doc(db, 'notices', noticeId), {
        noticeId,
        title: clampStr(input.title, FIELD_LIMITS.titleMax),
        category: clampStr(input.category || 'General', FIELD_LIMITS.categoryMax),
        badge: clampStr(input.badge || 'Notice', FIELD_LIMITS.badgeMax),
        content: clampStr(input.content, FIELD_LIMITS.contentMax),
        dateLabel: clampStr(input.dateLabel || new Date().toLocaleDateString('en-IN'), FIELD_LIMITS.dateLabelMax),
        isPinned: Boolean(input.isPinned),
        authorUid: actor.uid,
        authorName: clampStr(actor.displayName, FIELD_LIMITS.nameMax),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'notices', noticeId), {
        title: clampStr(input.title, FIELD_LIMITS.titleMax),
        category: clampStr(input.category || 'General', FIELD_LIMITS.categoryMax),
        badge: clampStr(input.badge || 'Notice', FIELD_LIMITS.badgeMax),
        content: clampStr(input.content, FIELD_LIMITS.contentMax),
        dateLabel: clampStr(input.dateLabel, FIELD_LIMITS.dateLabelMax),
        isPinned: Boolean(input.isPinned),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeNotice(noticeId: string): Promise<void> {
  const cleanId = sanitizeId(noticeId, 64);
  try {
    await deleteDoc(doc(db, 'notices', cleanId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `notices/${cleanId}`);
  }
}

// ---------------------------------------------------------------------------
// Students Roster (Teacher & Principal)
// ---------------------------------------------------------------------------
export async function fetchStudents(classFilter = 'All'): Promise<StudentRecord[]> {
  try {
    const q =
      classFilter && classFilter !== 'All'
        ? query(
            collection(db, 'students'),
            where('className', '==', classFilter),
            limit(500)
          )
        : query(collection(db, 'students'), limit(500));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as StudentRecord);
    return list.sort((a, b) => (a.sno || 0) - (b.sno || 0) || a.name.localeCompare(b.name));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'students');
  }
}

export async function fetchStudentById(studentId: string): Promise<StudentRecord | null> {
  const cleanId = sanitizeId(studentId, FIELD_LIMITS.idMax);
  try {
    const snap = await getDoc(doc(db, 'students', cleanId));
    return snap.exists() ? (snap.data() as StudentRecord) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `students/${cleanId}`);
  }
}

export async function saveStudent(student: Omit<StudentRecord, 'updatedAt'>): Promise<void> {
  const cleanId = sanitizeId(student.studentId, FIELD_LIMITS.idMax);
  if (!cleanId) throw new Error('Student ID is required.');
  const path = `students/${cleanId}`;
  try {
    await setDoc(doc(db, 'students', cleanId), {
      studentId: cleanId,
      sno: Number(student.sno) || 0,
      name: clampStr(student.name || 'Unnamed Student', FIELD_LIMITS.nameMax),
      fatherName: clampStr(student.fatherName, FIELD_LIMITS.nameMax),
      motherName: clampStr(student.motherName, FIELD_LIMITS.nameMax),
      dob: clampStr(student.dob, 30),
      gender: clampStr(student.gender, 20),
      className: clampStr(student.className || '6th', FIELD_LIMITS.classMax),
      section: clampStr(student.section || 'A', FIELD_LIMITS.sectionMax),
      stream: clampStr(student.stream, FIELD_LIMITS.streamMax),
      category: clampStr(student.category, 40),
      medium: clampStr(student.medium, 40),
      admissionNo: clampStr(student.admissionNo, 40),
      admissionDate: clampStr(student.admissionDate, 30),
      address: clampStr(student.address, FIELD_LIMITS.addressMax),
      contactNo: clampStr(student.contactNo, FIELD_LIMITS.mobileMax),
      linkedEmail: clampStr(student.linkedEmail, FIELD_LIMITS.emailMax).toLowerCase(),
      linkedUid: clampStr(student.linkedUid, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeStudent(studentId: string): Promise<void> {
  const cleanId = sanitizeId(studentId, FIELD_LIMITS.idMax);
  try {
    await deleteDoc(doc(db, 'students', cleanId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `students/${cleanId}`);
  }
}

export function normalizeRawStudentJson(raw: Record<string, unknown>, index: number): StudentRecord | null {
  const rawId =
    raw['Student ID'] ??
    raw.studentId ??
    raw['Registration No'] ??
    raw.Registration_No ??
    raw.registrationNo ??
    raw.UID ??
    raw.uid ??
    raw.id ??
    raw.Admission_No;
  const studentId = sanitizeId(String(rawId || ''), FIELD_LIMITS.idMax);
  const name = clampStr(raw.Name ?? raw.name ?? raw['Student Name'], FIELD_LIMITS.nameMax);
  if (!studentId || !name) return null;

  return {
    studentId,
    sno: Number(raw.Sno ?? raw.sno ?? index + 1) || index + 1,
    name,
    fatherName: clampStr(raw.FatherName ?? raw.fatherName ?? raw["Father's Name"], FIELD_LIMITS.nameMax),
    motherName: clampStr(raw.MotherName ?? raw.motherName ?? raw["Mother's Name"], FIELD_LIMITS.nameMax),
    dob: clampStr(raw.DOB ?? raw.dob, 30),
    gender: clampStr(raw.Gender ?? raw.gender, 20),
    className: clampStr(raw.Class ?? raw.className ?? '6th', FIELD_LIMITS.classMax),
    section: clampStr(raw.Section ?? raw.section ?? 'A', FIELD_LIMITS.sectionMax),
    stream: clampStr(raw.Stream ?? raw.stream, FIELD_LIMITS.streamMax),
    category: clampStr(raw.CasteCategory_Name ?? raw.category, 40),
    medium: clampStr(raw.Medium_Name ?? raw.medium, 40),
    admissionNo: clampStr(raw.Admission_No ?? raw.admissionNo, 40),
    admissionDate: clampStr(raw.Admission_Date ?? raw.admissionDate, 30),
    address: clampStr(raw.Cur_Address ?? raw.address, FIELD_LIMITS.addressMax),
    contactNo: clampStr(raw.ContactNo ?? raw.contactNo ?? raw['Contact No'], FIELD_LIMITS.mobileMax),
    linkedEmail: clampStr(raw.linkedEmail ?? raw.email, FIELD_LIMITS.emailMax).toLowerCase(),
    linkedUid: clampStr(raw.linkedUid, 128),
  };
}

export async function bulkImportStudents(
  items: StudentRecord[],
  teacherCountForMeta = 20
): Promise<{ imported: number; skippedDuplicates: number }> {
  const uniqueMap = new Map<string, StudentRecord>();
  let skippedDuplicates = 0;

  for (const item of items) {
    const id = sanitizeId(item.studentId, FIELD_LIMITS.idMax);
    if (!id) continue;
    if (uniqueMap.has(id)) {
      skippedDuplicates += 1;
      continue;
    }
    uniqueMap.set(id, { ...item, studentId: id });
  }

  const deduped = Array.from(uniqueMap.values());
  const chunkSize = 350;

  try {
    for (let i = 0; i < deduped.length; i += chunkSize) {
      const batch = writeBatch(db);
      const slice = deduped.slice(i, i + chunkSize);
      for (const s of slice) {
        batch.set(doc(db, 'students', s.studentId), {
          studentId: s.studentId,
          sno: Number(s.sno) || 0,
          name: clampStr(s.name, FIELD_LIMITS.nameMax),
          fatherName: clampStr(s.fatherName, FIELD_LIMITS.nameMax),
          motherName: clampStr(s.motherName, FIELD_LIMITS.nameMax),
          dob: clampStr(s.dob, 30),
          gender: clampStr(s.gender, 20),
          className: clampStr(s.className || '6th', FIELD_LIMITS.classMax),
          section: clampStr(s.section || 'A', FIELD_LIMITS.sectionMax),
          stream: clampStr(s.stream, FIELD_LIMITS.streamMax),
          category: clampStr(s.category, 40),
          medium: clampStr(s.medium, 40),
          admissionNo: clampStr(s.admissionNo, 40),
          admissionDate: clampStr(s.admissionDate, 30),
          address: clampStr(s.address, FIELD_LIMITS.addressMax),
          contactNo: clampStr(s.contactNo, FIELD_LIMITS.mobileMax),
          linkedEmail: clampStr(s.linkedEmail, FIELD_LIMITS.emailMax).toLowerCase(),
          linkedUid: clampStr(s.linkedUid, 128),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'students');
  }

  await syncSchoolMetaFromStudents(deduped, teacherCountForMeta);
  return { imported: deduped.length, skippedDuplicates };
}

// ---------------------------------------------------------------------------
// Teachers Directory (Admin / Staff)
// ---------------------------------------------------------------------------
export async function fetchTeachersPrivate(): Promise<TeacherRecord[]> {
  try {
    const q = query(collection(db, 'teachers'), orderBy('sno', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as TeacherRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'teachers');
  }
}

export async function fetchTeacherById(teacherId: string): Promise<TeacherRecord | null> {
  const cleanId = sanitizeId(teacherId, FIELD_LIMITS.idMax);
  if (!cleanId) return null;
  try {
    const snap = await getDoc(doc(db, 'teachers', cleanId));
    return snap.exists() ? (snap.data() as TeacherRecord) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `teachers/${cleanId}`);
  }
}

export async function updateTeacherAssignment(
  teacher: TeacherRecord,
  updates: {
    assignedClasses: string;
    subject?: string;
    designation?: string;
  }
): Promise<TeacherRecord> {
  const cleanId = sanitizeId(teacher.teacherId, FIELD_LIMITS.idMax);
  const nextAssigned = clampStr(updates.assignedClasses || 'Pending', 100);
  const nextSubject = clampStr(updates.subject ?? teacher.subject, 80);
  const nextDesignation = clampStr(updates.designation ?? teacher.designation, 80);

  try {
    await updateDoc(doc(db, 'teachers', cleanId), {
      assignedClasses: nextAssigned,
      subject: nextSubject,
      designation: nextDesignation,
      updatedAt: serverTimestamp(),
    });
    const pubSnap = await getDoc(doc(db, 'public_faculty', cleanId));
    if (pubSnap.exists()) {
      await updateDoc(doc(db, 'public_faculty', cleanId), {
        subject: nextSubject,
        designation: nextDesignation,
        updatedAt: serverTimestamp(),
      });
    }
    return {
      ...teacher,
      assignedClasses: nextAssigned,
      subject: nextSubject,
      designation: nextDesignation,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `teachers/${cleanId}`);
  }
}

export async function bulkImportTeachers(rawItems: Record<string, unknown>[]): Promise<number> {
  const uniqueMap = new Map<string, TeacherRecord>();
  rawItems.forEach((raw, idx) => {
    const rawId = raw['User ID'] ?? raw.teacherId ?? raw.userId ?? raw.id;
    const teacherId = sanitizeId(String(rawId || ''), FIELD_LIMITS.idMax);
    const name = clampStr(raw.Name ?? raw.name ?? raw['Teacher / Staff Name'], FIELD_LIMITS.nameMax);
    if (!teacherId || !name || uniqueMap.has(teacherId)) return;
    uniqueMap.set(teacherId, {
      teacherId,
      sno: Number(raw.Sno ?? raw.sno ?? idx + 1) || idx + 1,
      name,
      designation: clampStr(raw['Present Designation'] ?? raw.designation ?? 'Teacher', 80),
      subject: clampStr(raw['Present Subject'] ?? raw.subject, 80),
      mobile: clampStr(raw['Mobile No'] ?? raw.mobile, FIELD_LIMITS.mobileMax),
      postingStatus: clampStr(raw['Posting Status'] ?? raw.postingStatus ?? 'Working', 40),
      email: clampStr(raw.email, FIELD_LIMITS.emailMax).toLowerCase(),
      assignedClasses: clampStr(raw.assignedClasses ?? 'Pending', 100),
    });
  });

  const list = Array.from(uniqueMap.values());
  try {
    const batch = writeBatch(db);
    for (const t of list) {
      batch.set(doc(db, 'teachers', t.teacherId), {
        ...t,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'public_faculty', t.teacherId), {
        teacherId: t.teacherId,
        sno: t.sno,
        name: t.name,
        designation: t.designation,
        subject: t.subject,
        postingStatus: t.postingStatus,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'teachers');
  }
  return list.length;
}

// ---------------------------------------------------------------------------
// Exam Results & Marks Upload (Teacher & Student)
// ---------------------------------------------------------------------------
export async function fetchExamResultsByClass(className: string, examId: string): Promise<ExamResult[]> {
  try {
    const constraints = [where('examId', '==', examId), limit(500)];
    if (className && className !== 'All') {
      constraints.unshift(where('className', '==', className));
    }
    const q = query(collection(db, 'exam_results'), ...constraints);
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ExamResult);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'exam_results');
  }
}

export async function fetchAllExamResultsRecent(limitCount = 300): Promise<ExamResult[]> {
  try {
    const q = query(collection(db, 'exam_results'), limit(limitCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ExamResult);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'exam_results');
  }
}

export async function fetchExamResultsForStudent(studentId: string): Promise<ExamResult[]> {
  const cleanId = sanitizeId(studentId, FIELD_LIMITS.idMax);
  if (!cleanId) return [];
  try {
    const q = query(
      collection(db, 'exam_results'),
      where('studentId', '==', cleanId),
      where('isPublished', '==', true),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ExamResult);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'exam_results');
  }
}

export async function saveStudentExamResult(
  params: {
    student: StudentRecord;
    examId: string;
    examLabel: string;
    session: string;
    subjects: SubjectMark[];
    attendancePct: number;
    remarks: string;
    isPublished: boolean;
  },
  actor: UserAccount
): Promise<ExamResult> {
  const cleanStudentId = sanitizeId(params.student.studentId, FIELD_LIMITS.idMax);
  const cleanExamId = sanitizeId(params.examId, 40);
  const resultId = sanitizeId(`${cleanStudentId}_${cleanExamId}`, FIELD_LIMITS.resultIdMax);
  const path = `exam_results/${resultId}`;

  const summary = calculateResultSummary(params.subjects.slice(0, FIELD_LIMITS.subjectsMaxCount));
  const cleanAttendancePct = Math.max(0, Math.min(100, Number(params.attendancePct) || 0));

  const basePayload = {
    resultId,
    studentId: cleanStudentId,
    studentName: clampStr(params.student.name, FIELD_LIMITS.nameMax),
    fatherName: clampStr(params.student.fatherName, FIELD_LIMITS.nameMax),
    className: clampStr(params.student.className, FIELD_LIMITS.classMax),
    section: clampStr(params.student.section || 'A', FIELD_LIMITS.sectionMax),
    examId: cleanExamId,
    examLabel: clampStr(params.examLabel, 80),
    session: clampStr(params.session || SCHOOL_INFO.session, 20),
    subjects: summary.subjects,
    totalObtained: summary.totalObtained,
    totalMax: summary.totalMax,
    percentage: summary.percentage,
    grade: summary.grade,
    resultStatus: summary.resultStatus,
    attendancePct: cleanAttendancePct,
    remarks: clampStr(params.remarks, FIELD_LIMITS.remarksMax),
    isPublished: Boolean(params.isPublished),
    updatedByUid: actor.uid,
    updatedByName: clampStr(actor.displayName, FIELD_LIMITS.nameMax),
  };

  try {
    const existingSnap = await getDoc(doc(db, 'exam_results', resultId));
    if (existingSnap.exists()) {
      const updatePayload = {
        studentName: basePayload.studentName,
        fatherName: basePayload.fatherName,
        className: basePayload.className,
        section: basePayload.section,
        examLabel: basePayload.examLabel,
        session: basePayload.session,
        subjects: basePayload.subjects,
        totalObtained: basePayload.totalObtained,
        totalMax: basePayload.totalMax,
        percentage: basePayload.percentage,
        grade: basePayload.grade,
        resultStatus: basePayload.resultStatus,
        attendancePct: basePayload.attendancePct,
        remarks: basePayload.remarks,
        isPublished: basePayload.isPublished,
        updatedByUid: basePayload.updatedByUid,
        updatedByName: basePayload.updatedByName,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, 'exam_results', resultId), updatePayload);
    } else {
      await setDoc(doc(db, 'exam_results', resultId), {
        ...basePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }

  return basePayload;
}

// ---------------------------------------------------------------------------
// Attendance Records (Optional Daily View)
// ---------------------------------------------------------------------------
export async function fetchAttendanceByClassDate(
  date: string,
  className: string
): Promise<Record<string, AttendanceStatus>> {
  try {
    const q =
      className && className !== 'All'
        ? query(
            collection(db, 'attendance_records'),
            where('date', '==', date),
            where('className', '==', className),
            limit(200)
          )
        : query(collection(db, 'attendance_records'), where('date', '==', date), limit(300));
    const snap = await getDocs(q);
    const map: Record<string, AttendanceStatus> = {};
    snap.docs.forEach((d) => {
      const rec = d.data() as AttendanceRecord;
      map[rec.studentId] = rec.status;
    });
    return map;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'attendance_records');
  }
}

export async function saveAttendanceBatch(
  date: string,
  className: string,
  records: { studentId: string; status: AttendanceStatus }[],
  actor: UserAccount
): Promise<number> {
  try {
    const batch = writeBatch(db);
    for (const r of records) {
      const cleanSid = sanitizeId(r.studentId, FIELD_LIMITS.idMax);
      const recordId = sanitizeId(`${date}_${cleanSid}`, 80);
      batch.set(doc(db, 'attendance_records', recordId), {
        recordId,
        date,
        className: clampStr(className, FIELD_LIMITS.classMax),
        studentId: cleanSid,
        status: r.status,
        markedByUid: actor.uid,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return records.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'attendance_records');
  }
}

export async function fetchStudentAttendanceForDate(
  studentId: string,
  date: string
): Promise<AttendanceStatus | null> {
  const cleanSid = sanitizeId(studentId, FIELD_LIMITS.idMax);
  const recordId = sanitizeId(`${date}_${cleanSid}`, 80);
  try {
    const snap = await getDoc(doc(db, 'attendance_records', recordId));
    return snap.exists() ? (snap.data() as AttendanceRecord).status : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `attendance_records/${recordId}`);
  }
}

// ---------------------------------------------------------------------------
// Principal / Admin Access & Role Invites Management
// ---------------------------------------------------------------------------
export async function fetchAccessRequests(): Promise<AccessRequest[]> {
  try {
    const q = query(collection(db, 'access_requests'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AccessRequest);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'access_requests');
  }
}

export async function fetchRoleInvites(): Promise<RoleInvite[]> {
  try {
    const q = query(collection(db, 'role_invites'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as RoleInvite);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'role_invites');
  }
}

export async function fetchAllUserAccounts(): Promise<UserAccount[]> {
  try {
    const q = query(collection(db, 'users'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserAccount);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function upsertRoleInvite(
  invite: {
    email: string;
    role: 'principal' | 'teacher' | 'student';
    schoolId: string;
    className: string;
    displayName: string;
  },
  actor: UserAccount
): Promise<void> {
  const cleanEmail = clampStr(invite.email, FIELD_LIMITS.emailMax).toLowerCase();
  if (!cleanEmail.includes('@')) throw new Error('Enter a valid email address.');
  const path = `role_invites/${cleanEmail}`;
  const cleanSchoolId = sanitizeId(invite.schoolId, FIELD_LIMITS.idMax);
  const cleanClassName = clampStr(invite.className, FIELD_LIMITS.classMax);
  const cleanName = clampStr(invite.displayName || cleanEmail.split('@')[0], FIELD_LIMITS.nameMax);

  try {
    const snap = await getDoc(doc(db, 'role_invites', cleanEmail));
    if (snap.exists()) {
      await updateDoc(doc(db, 'role_invites', cleanEmail), {
        role: invite.role,
        schoolId: cleanSchoolId,
        className: cleanClassName,
        displayName: cleanName,
      });
    } else {
      await setDoc(doc(db, 'role_invites', cleanEmail), {
        email: cleanEmail,
        role: invite.role,
        schoolId: cleanSchoolId,
        className: cleanClassName,
        displayName: cleanName,
        createdByUid: actor.uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function approveAccessRequest(
  req: AccessRequest,
  actor: UserAccount
): Promise<void> {
  const cleanEmail = clampStr(req.email, FIELD_LIMITS.emailMax).toLowerCase();
  const cleanSchoolId = sanitizeId(req.schoolId, FIELD_LIMITS.idMax);

  let className = '';
  if (req.requestedRole === 'student') {
    const stu = await fetchStudentById(cleanSchoolId);
    className = stu?.className || '';
  }

  await upsertRoleInvite(
    {
      email: cleanEmail,
      role: req.requestedRole,
      schoolId: cleanSchoolId,
      className,
      displayName: req.displayName,
    },
    actor
  );

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'access_requests', req.uid), {
      status: 'approved',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', req.uid), {
      role: req.requestedRole,
      schoolId: cleanSchoolId,
      className,
      updatedAt: serverTimestamp(),
    });
    if (req.requestedRole === 'student') {
      const stuSnap = await getDoc(doc(db, 'students', cleanSchoolId));
      if (stuSnap.exists()) {
        batch.update(doc(db, 'students', cleanSchoolId), {
          linkedEmail: cleanEmail,
          linkedUid: req.uid,
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `access_requests/${req.uid}`);
  }
}

export async function rejectAccessRequest(uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'access_requests', uid), {
      status: 'rejected',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `access_requests/${uid}`);
  }
}

export async function removeRoleInvite(email: string): Promise<void> {
  const cleanEmail = clampStr(email, FIELD_LIMITS.emailMax).toLowerCase();
  try {
    await deleteDoc(doc(db, 'role_invites', cleanEmail));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `role_invites/${cleanEmail}`);
  }
}

// ---------------------------------------------------------------------------
// UMS ID + Password Authentication & Account Provisioning
// ---------------------------------------------------------------------------
export function buildUmsAuthEmail(
  role: 'student' | 'teacher' | 'principal',
  schoolId: string
): string {
  const cleanId = sanitizeId(schoolId, FIELD_LIMITS.idMax).toLowerCase();
  const prefix = role === 'student' ? 'stu' : role === 'teacher' ? 'tch' : 'prin';
  return `${prefix}_${cleanId}@gsssskiyampur.in`;
}

export async function activatePrincipalWithPassword(params: {
  principalId: string;
  displayName: string;
  password: string;
}): Promise<User> {
  const cleanId = sanitizeId(params.principalId, FIELD_LIMITS.idMax);
  const cleanName = clampStr(params.displayName || 'Principal Office', FIELD_LIMITS.nameMax);
  const pwd = params.password.trim();
  if (!cleanId || pwd.length < 6) {
    throw new Error('Principal ID and a password (min 6 characters) are required.');
  }

  const loginEmail = buildUmsAuthEmail('principal', cleanId);
  let signedUser: User | null = null;

  const runActivation = async () => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, loginEmail, pwd);
      signedUser = cred.user;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        throw new Error('EMAIL_PASSWORD_DISABLED');
      }
      if (code === 'auth/email-already-in-use') {
        try {
          const cred = await signInWithEmailAndPassword(auth, loginEmail, pwd);
          signedUser = cred.user;
        } catch {
          throw new Error(
            'This Principal ID already exists with a different password. Switch to Principal Sign In.'
          );
        }
      } else {
        throw err;
      }
    }

    if (!signedUser) {
      throw new Error('Could not initialize Principal session.');
    }

    const uid = sanitizeId(signedUser.uid, 128);
    try {
      const lockSnap = await getDoc(doc(db, 'school_bootstrap', 'principal_lock'));
      if (lockSnap.exists()) {
        throw new Error('Principal ID is already activated. Please use Principal Sign In.');
      }

      // Step 1: Atomically claim one-time bootstrap lock + admin record
      const batch1 = writeBatch(db);
      batch1.set(doc(db, 'admins', uid), {
        uid,
        email: loginEmail,
        name: cleanName,
        createdAt: serverTimestamp(),
      });
      batch1.set(doc(db, 'school_bootstrap', 'principal_lock'), {
        lockId: 'principal_lock',
        adminUid: uid,
        createdAt: serverTimestamp(),
      });
      await batch1.commit();

      // Step 2: Now isAdmin() is active in Firestore rules — write users/{uid} + login alias
      const batch2 = writeBatch(db);
      batch2.set(doc(db, 'users', uid), {
        uid,
        email: loginEmail,
        displayName: cleanName,
        role: 'principal',
        schoolId: cleanId,
        className: 'All',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch2.set(doc(db, 'login_aliases', cleanId), {
        aliasId: cleanId,
        loginEmail,
        updatedAt: serverTimestamp(),
      });
      await batch2.commit();
    } catch (err) {
      await fbSignOut(auth).catch(() => undefined);
      throw err;
    }
  };

  const activePromise = runActivation();
  pendingActivationPromise = activePromise;
  try {
    await activePromise;
    if (!signedUser) {
      throw new Error('Could not complete Principal activation.');
    }
    return signedUser;
  } finally {
    if (pendingActivationPromise === activePromise) {
      pendingActivationPromise = null;
    }
  }
}

export async function signInWithUmsCredentials(
  identifier: string,
  password: string,
  roleFilter?: 'student' | 'teacher' | 'principal'
): Promise<User> {
  const raw = identifier.trim();
  const pwd = password.trim();
  if (!raw || !pwd) {
    throw new Error('Enter your School ID (or Mobile No) and Password.');
  }

  // Direct email login if user typed an email address
  if (raw.includes('@')) {
    try {
      const cred = await signInWithEmailAndPassword(auth, raw.toLowerCase(), pwd);
      return cred.user;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        throw new Error('EMAIL_PASSWORD_DISABLED');
      }
      throw new Error('The ID or password is incorrect. Please check your credentials.');
    }
  }

  const cleanId = sanitizeId(raw, FIELD_LIMITS.idMax);
  const candidates: string[] = [];
  const expectedPrefix =
    roleFilter === 'student'
      ? 'stu_'
      : roleFilter === 'teacher'
        ? 'tch_'
        : roleFilter === 'principal'
          ? 'prin_'
          : '';

  // 1. Check exact alias (e.g., Teacher Mobile Number, Student Admission No, or Principal ID)
  try {
    const aliasSnap = await getDoc(doc(db, 'login_aliases', cleanId));
    if (aliasSnap.exists()) {
      const aliasData = aliasSnap.data() as { loginEmail?: string };
      if (
        aliasData.loginEmail &&
        (!expectedPrefix || aliasData.loginEmail.startsWith(expectedPrefix))
      ) {
        candidates.push(aliasData.loginEmail);
      }
    }
  } catch {
    // Ignore alias miss
  }

  // 2. Fallback deterministic synthetic emails scoped to selected login portal
  const lower = cleanId.toLowerCase();
  if (!roleFilter || roleFilter === 'student') {
    candidates.push(`stu_${lower}@gsssskiyampur.in`);
  }
  if (!roleFilter || roleFilter === 'teacher') {
    candidates.push(`tch_${lower}@gsssskiyampur.in`);
  }
  if (!roleFilter || roleFilter === 'principal') {
    candidates.push(`prin_${lower}@gsssskiyampur.in`);
  }

  const uniqueCandidates = Array.from(new Set(candidates));
  for (const emailCandidate of uniqueCandidates) {
    try {
      const cred = await signInWithEmailAndPassword(auth, emailCandidate, pwd);
      return cred.user;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        throw new Error('EMAIL_PASSWORD_DISABLED');
      }
      if (code === 'auth/too-many-requests') {
        throw new Error('Too many login attempts. Please wait a minute and try again.');
      }
      // Try next candidate
    }
  }

  const roleLabel =
    roleFilter === 'student'
      ? 'Student'
      : roleFilter === 'teacher'
        ? 'Teacher'
        : roleFilter === 'principal'
          ? 'Principal'
          : 'School';

  throw new Error(
    `${roleLabel} ID or Password did not match, or this ID has not been provisioned yet in Firebase.`
  );
}

export interface ProvisionUmsInput {
  role: 'student' | 'teacher' | 'principal';
  schoolId: string;
  password: string;
  displayName: string;
  className?: string;
  aliasId?: string;
}

const waitMs = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function provisionUmsLoginAccount(
  params: ProvisionUmsInput
): Promise<{ uid: string; loginEmail: string; status: 'created' | 'synced' | 'existing_mismatch' }> {
  const cleanId = sanitizeId(params.schoolId, FIELD_LIMITS.idMax);
  const pwd = params.password.trim();
  if (!cleanId || pwd.length < 6) {
    throw new Error('School ID and a password (min 6 characters) are required.');
  }

  const loginEmail = buildUmsAuthEmail(params.role, cleanId);
  const provAuth = getProvisionerAuth();
  let targetUid = '';
  let isNewlyCreated = false;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const created = await createUserWithEmailAndPassword(provAuth, loginEmail, pwd);
      targetUid = created.user.uid;
      isNewlyCreated = true;
      break;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        throw new Error('EMAIL_PASSWORD_DISABLED');
      }
      if (code === 'auth/too-many-requests' && attempt < 2) {
        await waitMs(1500 * (attempt + 1));
        continue;
      }
      if (code === 'auth/email-already-in-use') {
        try {
          const signed = await signInWithEmailAndPassword(provAuth, loginEmail, pwd);
          targetUid = signed.user.uid;
          break;
        } catch (signErr: unknown) {
          const signCode = (signErr as { code?: string })?.code || '';
          if (signCode === 'auth/wrong-password' || signCode === 'auth/invalid-credential') {
            await fbSignOut(provAuth).catch(() => undefined);
            return { uid: '', loginEmail, status: 'existing_mismatch' };
          }
          throw signErr;
        }
      }
      throw err;
    }
  }

  await fbSignOut(provAuth).catch(() => undefined);
  if (!targetUid) {
    return { uid: '', loginEmail, status: 'existing_mismatch' };
  }

  // Bind role and School ID in /users/{uid} as Admin
  const userPath = `users/${targetUid}`;
  try {
    if (isNewlyCreated) {
      await setDoc(doc(db, 'users', targetUid), {
        uid: targetUid,
        email: loginEmail,
        displayName: clampStr(params.displayName, FIELD_LIMITS.nameMax),
        role: params.role,
        schoolId: cleanId,
        className: clampStr(params.className || '', FIELD_LIMITS.classMax),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const userSnap = await getDoc(doc(db, 'users', targetUid));
      if (userSnap.exists()) {
        await updateDoc(doc(db, 'users', targetUid), {
          displayName: clampStr(params.displayName, FIELD_LIMITS.nameMax),
          role: params.role,
          schoolId: cleanId,
          className: clampStr(params.className || '', FIELD_LIMITS.classMax),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'users', targetUid), {
          uid: targetUid,
          email: loginEmail,
          displayName: clampStr(params.displayName, FIELD_LIMITS.nameMax),
          role: params.role,
          schoolId: cleanId,
          className: clampStr(params.className || '', FIELD_LIMITS.classMax),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    if (params.role === 'principal') {
      await setDoc(doc(db, 'admins', targetUid), {
        uid: targetUid,
        email: loginEmail,
        name: clampStr(params.displayName, FIELD_LIMITS.nameMax),
        createdAt: serverTimestamp(),
      });
    }

    if (params.aliasId) {
      const cleanAlias = sanitizeId(params.aliasId, FIELD_LIMITS.idMax);
      if (cleanAlias) {
        await setDoc(doc(db, 'login_aliases', cleanAlias), {
          aliasId: cleanAlias,
          loginEmail,
          updatedAt: serverTimestamp(),
        });
      }
    }

    // Also store alias by raw schoolId for principal login lookup
    if (params.role === 'principal') {
      await setDoc(doc(db, 'login_aliases', cleanId), {
        aliasId: cleanId,
        loginEmail,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }

  return { uid: targetUid, loginEmail, status: isNewlyCreated ? 'created' : 'synced' };
}

export async function provisionBulkUmsAccounts(
  accounts: ProvisionUmsInput[],
  onProgress?: (completed: number, total: number, currentName: string) => void
): Promise<{ created: number; synced: number; skippedMismatch: number }> {
  let created = 0;
  let synced = 0;
  let skippedMismatch = 0;

  for (let i = 0; i < accounts.length; i++) {
    const acct = accounts[i];
    onProgress?.(i + 1, accounts.length, `${acct.displayName} (${acct.schoolId})`);
    const res = await provisionUmsLoginAccount(acct);
    if (res.status === 'created') created += 1;
    else if (res.status === 'synced') synced += 1;
    else skippedMismatch += 1;

    // Gentle pacing every 10 accounts to stay well below Auth burst rate limits
    if ((i + 1) % 10 === 0) {
      await waitMs(150);
    }
  }

  return { created, synced, skippedMismatch };
}


