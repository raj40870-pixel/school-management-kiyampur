import { ResultStatus, SchoolMetaStats, SubjectMark } from '../types/school';

export const SCHOOL_INFO = {
  name: 'Govt. Senior Secondary Smart School, Kiyampur',
  shortName: 'GSSSS Kiyampur',
  punjabiName: 'ਸਰਕਾਰੀ ਸੀਨੀਅਰ ਸੈਕੰਡਰੀ ਸਮਾਰਟ ਸਕੂਲ, ਕਿਆਮਪੁਰ',
  udiseCode: '03020101002',
  block: 'Ajnala',
  district: 'Amritsar',
  state: 'Punjab',
  pinCode: '143102',
  established: 1954,
  session: '2025-26',
  board: 'Punjab School Education Board (PSEB)',
  logoUrl: '/images/school_logo.jpg',
  portalUrl: 'https://school-management-kiyampur.schoolportal.workers.dev',
};

export const BOOTSTRAPPED_ADMIN_EMAIL = 'kamaljitlpu27@gmail.com';

export const CLASS_LABELS: Record<string, string> = {
  All: 'All Classes',
  '6th': 'Class 6th',
  '7th': 'Class 7th',
  '8th': 'Class 8th',
  '9th': 'Class 9th',
  '10th': 'Class 10th',
  '12th': 'Class 12th',
};

export const CLASS_OPTIONS = ['6th', '7th', '8th', '9th', '10th', '12th'] as const;

export const EXAM_TERMS = [
  { examId: 'term1_2025_26', examLabel: 'Term-1 / Half-Yearly Exam 2025-26', shortLabel: 'Term-1' },
  { examId: 'preboard_2025_26', examLabel: 'Pre-Board / Unit Assessment 2025-26', shortLabel: 'Pre-Board' },
  { examId: 'final_2025_26', examLabel: 'Annual / Final Exam 2025-26', shortLabel: 'Final Exam' },
] as const;

export const DEFAULT_SUBJECTS_BY_CLASS: Record<string, { name: string; max: number }[]> = {
  '6th': [
    { name: 'Punjabi', max: 100 },
    { name: 'English', max: 100 },
    { name: 'Hindi', max: 100 },
    { name: 'Mathematics', max: 100 },
    { name: 'Science', max: 100 },
    { name: 'Social Science', max: 100 },
  ],
  '7th': [
    { name: 'Punjabi', max: 100 },
    { name: 'English', max: 100 },
    { name: 'Hindi', max: 100 },
    { name: 'Mathematics', max: 100 },
    { name: 'Science', max: 100 },
    { name: 'Social Science', max: 100 },
  ],
  '8th': [
    { name: 'Punjabi', max: 100 },
    { name: 'English', max: 100 },
    { name: 'Hindi', max: 100 },
    { name: 'Mathematics', max: 100 },
    { name: 'Science', max: 100 },
    { name: 'Social Science', max: 100 },
  ],
  '9th': [
    { name: 'Punjabi', max: 100 },
    { name: 'English', max: 100 },
    { name: 'Mathematics', max: 100 },
    { name: 'Science', max: 100 },
    { name: 'Social Studies', max: 100 },
    { name: 'Computer / NSQF Vocational', max: 100 },
  ],
  '10th': [
    { name: 'Punjabi', max: 100 },
    { name: 'English', max: 100 },
    { name: 'Mathematics', max: 100 },
    { name: 'Science', max: 100 },
    { name: 'Social Studies', max: 100 },
    { name: 'Computer / NSQF Vocational', max: 100 },
  ],
  '12th': [
    { name: 'General English', max: 100 },
    { name: 'General Punjabi', max: 100 },
    { name: 'Political Science / Elective 1', max: 100 },
    { name: 'Physical Education / Elective 2', max: 100 },
    { name: 'Computer / Vocational NSQF', max: 100 },
  ],
};

export interface VerifiedTeacherAssignment {
  status: 'pending' | 'non_teaching' | 'verified';
  classes: string[];
  label: string;
}

/**
 * Parses teacher class allocation strictly.
 * Legacy/default 'All', 'Pending', 'Unassigned', or blank strings are treated as
 * pending Principal verification so unverified teachers never claim unconfirmed classes.
 */
export function parseVerifiedTeacherClasses(
  assignedClasses?: string
): VerifiedTeacherAssignment {
  const raw = String(assignedClasses || '').trim();
  const normalized = raw.toLowerCase();

  if (
    !raw ||
    normalized === 'all' ||
    normalized === 'pending' ||
    normalized === 'unassigned'
  ) {
    return {
      status: 'pending',
      classes: [],
      label: 'Pending Principal Verification',
    };
  }

  if (normalized === 'non-teaching' || normalized === 'non_teaching' || normalized === 'office') {
    return {
      status: 'non_teaching',
      classes: [],
      label: 'Non-Teaching / Administrative',
    };
  }

  const allowedSet = new Set<string>(CLASS_OPTIONS);
  const parsedClasses = Array.from(
    new Set(
      raw
        .split(',')
        .map((c) => c.trim())
        .filter((c) => allowedSet.has(c))
    )
  );

  if (parsedClasses.length === 0) {
    return {
      status: 'pending',
      classes: [],
      label: 'Pending Principal Verification',
    };
  }

  return {
    status: 'verified',
    classes: parsedClasses,
    label:
      parsedClasses.length === CLASS_OPTIONS.length
        ? 'All Classes (6th–12th Verified)'
        : parsedClasses.join(', '),
  };
}

export function computeGradeForScore(obtained: number, max: number): string {
  const pct = max > 0 ? (obtained / max) * 100 : 0;
  if (pct >= 91) return 'A1';
  if (pct >= 81) return 'A2';
  if (pct >= 71) return 'B1';
  if (pct >= 61) return 'B2';
  if (pct >= 51) return 'C1';
  if (pct >= 41) return 'C2';
  if (pct >= 33) return 'D';
  return 'E';
}

export function calculateResultSummary(subjects: SubjectMark[]): {
  subjects: SubjectMark[];
  totalObtained: number;
  totalMax: number;
  percentage: number;
  grade: string;
  resultStatus: ResultStatus;
} {
  const enriched = subjects.map((sub) => {
    const cleanMax = Math.max(1, Math.min(500, Number(sub.max) || 100));
    const cleanObtained = Math.max(0, Math.min(cleanMax, Number(sub.obtained) || 0));
    return {
      name: sub.name.trim().slice(0, 80),
      obtained: cleanObtained,
      max: cleanMax,
      grade: computeGradeForScore(cleanObtained, cleanMax),
    };
  });

  const totalObtained = enriched.reduce((sum, s) => sum + s.obtained, 0);
  const totalMax = enriched.reduce((sum, s) => sum + s.max, 0);
  const percentage = totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(2)) : 0;
  const grade = computeGradeForScore(totalObtained, totalMax);

  const failedSubjects = enriched.filter((s) => (s.obtained / s.max) * 100 < 33).length;
  let resultStatus: ResultStatus = 'Pass';
  if (failedSubjects === 1 || failedSubjects === 2) {
    resultStatus = 'Compartment';
  } else if (failedSubjects >= 3) {
    resultStatus = 'Fail';
  }

  return { subjects: enriched, totalObtained, totalMax, percentage, grade, resultStatus };
}

export const EMPTY_SCHOOL_STATS: SchoolMetaStats = {
  totalStudents: 0,
  totalTeachers: 0,
  classesCount: 0,
  udiseCode: SCHOOL_INFO.udiseCode,
  schoolName: SCHOOL_INFO.name,
  classBreakdown: {},
};
