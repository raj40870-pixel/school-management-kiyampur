export type UserRole = 'principal' | 'teacher' | 'student' | 'pending';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  schoolId: string;
  className: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RoleInvite {
  email: string;
  role: 'principal' | 'teacher' | 'student';
  schoolId: string;
  className: string;
  displayName: string;
  createdByUid: string;
  createdAt?: unknown;
}

export interface AccessRequest {
  uid: string;
  email: string;
  displayName: string;
  requestedRole: 'teacher' | 'student';
  schoolId: string;
  verificationHint: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SchoolNotice {
  noticeId: string;
  title: string;
  category: string;
  badge: string;
  content: string;
  dateLabel: string;
  isPinned: boolean;
  authorUid: string;
  authorName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicFacultyMember {
  teacherId: string;
  sno: number;
  name: string;
  designation: string;
  subject: string;
  postingStatus: string;
  updatedAt?: unknown;
}

export interface SchoolMetaStats {
  totalStudents: number;
  totalTeachers: number;
  classesCount: number;
  udiseCode: string;
  schoolName: string;
  classBreakdown: Record<string, number>;
  updatedAt?: unknown;
}

export interface TeacherRecord {
  teacherId: string;
  sno: number;
  name: string;
  designation: string;
  subject: string;
  mobile: string;
  postingStatus: string;
  email: string;
  assignedClasses: string;
  updatedAt?: unknown;
}

export interface StudentRecord {
  studentId: string;
  sno: number;
  name: string;
  fatherName: string;
  motherName: string;
  dob: string;
  gender: string;
  className: string;
  section: string;
  stream: string;
  category: string;
  medium: string;
  admissionNo: string;
  admissionDate: string;
  address: string;
  contactNo: string;
  linkedEmail: string;
  linkedUid: string;
  updatedAt?: unknown;
}

export interface SubjectMark {
  name: string;
  obtained: number;
  max: number;
  grade?: string;
}

export type ResultStatus = 'Pass' | 'Compartment' | 'Fail' | 'Pending';

export interface ExamResult {
  resultId: string;
  studentId: string;
  studentName: string;
  fatherName: string;
  className: string;
  section: string;
  examId: string;
  examLabel: string;
  session: string;
  subjects: SubjectMark[];
  totalObtained: number;
  totalMax: number;
  percentage: number;
  grade: string;
  resultStatus: ResultStatus;
  attendancePct: number;
  remarks: string;
  isPublished: boolean;
  updatedByUid: string;
  updatedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AttendanceStatus = 'Present' | 'Absent' | 'Leave';

export interface AttendanceRecord {
  recordId: string;
  date: string;
  className: string;
  studentId: string;
  status: AttendanceStatus;
  markedByUid: string;
  updatedAt?: unknown;
}

export const FIELD_LIMITS = {
  idMax: 40,
  resultIdMax: 128,
  nameMax: 120,
  emailMax: 160,
  titleMax: 200,
  contentMax: 2000,
  categoryMax: 60,
  badgeMax: 40,
  dateLabelMax: 40,
  classMax: 20,
  sectionMax: 10,
  streamMax: 60,
  addressMax: 250,
  remarksMax: 300,
  subjectNameMax: 80,
  subjectsMaxCount: 12,
  mobileMax: 20,
} as const;

export function sanitizeId(raw: string, maxLen = 40): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, maxLen);
}

export function clampStr(raw: unknown, maxLen: number): string {
  return String(raw ?? '').trim().slice(0, maxLen);
}
