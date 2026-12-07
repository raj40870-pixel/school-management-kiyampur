import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bell,
  CheckCircle2,
  CloudUpload,
  FileText,
  Globe,
  KeyRound,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { getFirebaseProjectId } from '../firebase';
import {
  CLASS_LABELS,
  CLASS_OPTIONS,
  parseVerifiedTeacherClasses,
  SCHOOL_INFO,
} from '../data/schoolDefaults';
import {
  approveAccessRequest,
  bulkImportStudents,
  bulkImportTeachers,
  fetchAccessRequests,
  fetchAllExamResultsRecent,
  fetchTeachersPrivate,
  normalizeRawStudentJson,
  provisionBulkUmsAccounts,
  provisionUmsLoginAccount,
  ProvisionUmsInput,
  rejectAccessRequest,
  removeNotice,
  removeStudent,
  saveNotice,
  saveStudent,
  updateTeacherAssignment,
} from '../services/schoolService';
import { parseOfficialCredentialsPdf } from '../utils/credentialsPdfParser';
import {
  AccessRequest,
  ExamResult,
  SchoolNotice,
  StudentRecord,
  TeacherRecord,
  UserAccount,
} from '../types/school';

interface PrincipalDashboardProps {
  currentUser: UserAccount;
  students: StudentRecord[];
  notices: SchoolNotice[];
  onRefreshData: () => Promise<void>;
  onPreviewStudent: (student: StudentRecord) => void;
}

type PrincipalSubTab = 'overview' | 'faculty' | 'notices' | 'roster' | 'access';

export const PrincipalDashboard: React.FC<PrincipalDashboardProps> = ({
  currentUser,
  students,
  notices,
  onRefreshData,
  onPreviewStudent,
}) => {
  const [subTab, setSubTab] = useState<PrincipalSubTab>('overview');
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [results, setResults] = useState<ExamResult[]>([]);
  const [accessRequests, setAccessRequests] = useState<AccessRequest[]>([]);
  const [busy, setBusy] = useState(false);
  const [provisionLoginsOnImport, setProvisionLoginsOnImport] = useState(true);
  const [provisionProgress, setProvisionProgress] = useState('');
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Notice Form
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeCategory, setNoticeCategory] = useState('Academic');
  const [noticeBadge, setNoticeBadge] = useState('Official');
  const [noticeDateLabel, setNoticeDateLabel] = useState(() =>
    new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  );
  const [noticeContent, setNoticeContent] = useState('');
  const [noticePinned, setNoticePinned] = useState(true);

  // Add Student Form
  const [newStuId, setNewStuId] = useState('');
  const [newStuName, setNewStuName] = useState('');
  const [newStuFather, setNewStuFather] = useState('');
  const [newStuClass, setNewStuClass] = useState('10th');
  const [newStuSection, setNewStuSection] = useState('A');
  const [newStuDob, setNewStuDob] = useState('');
  const [newStuContact, setNewStuContact] = useState('');

  // Provision UMS ID + Password Account Form
  const [acctRole, setAcctRole] = useState<'teacher' | 'student' | 'principal'>('teacher');
  const [acctSchoolId, setAcctSchoolId] = useState('');
  const [acctPassword, setAcctPassword] = useState('');
  const [acctName, setAcctName] = useState('');
  const [acctClass, setAcctClass] = useState('');
  const [acctAlias, setAcctAlias] = useState('');

  // Teacher Class / Subject Verification Drafts
  const [teacherDrafts, setTeacherDrafts] = useState<
    Record<string, { assignedClasses: string; subject: string }>
  >({});
  const [savingTeacherId, setSavingTeacherId] = useState<string | null>(null);

  const loadAdminCollections = async () => {
    try {
      const [tList, rList, reqList] = await Promise.all([
        fetchTeachersPrivate(),
        fetchAllExamResultsRecent(300),
        fetchAccessRequests(),
      ]);
      setTeachers(tList);
      const nextDrafts: Record<string, { assignedClasses: string; subject: string }> = {};
      tList.forEach((t) => {
        const parsed = parseVerifiedTeacherClasses(t.assignedClasses);
        nextDrafts[t.teacherId] = {
          assignedClasses:
            parsed.status === 'verified'
              ? parsed.classes.join(', ')
              : parsed.status === 'non_teaching'
                ? 'Non-Teaching'
                : 'Pending',
          subject: t.subject || '',
        };
      });
      setTeacherDrafts(nextDrafts);
      setResults(rList);
      setAccessRequests(reqList);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load admin records.');
    }
  };

  useEffect(() => {
    void loadAdminCollections();
  }, []);

  const classCounts = useMemo(() => {
    const map: Record<string, number> = {};
    CLASS_OPTIONS.forEach((c) => (map[c] = 0));
    students.forEach((s) => {
      map[s.className] = (map[s.className] || 0) + 1;
    });
    return map;
  }, [students]);

  const analytics = useMemo(() => {
    const published = results.filter((r) => r.isPublished);
    const passed = published.filter((r) => r.resultStatus === 'Pass').length;
    const passRate = published.length ? Math.round((passed / published.length) * 100) : 0;
    const toppers = [...published]
      .sort((a, b) => b.percentage - a.percentage)
      .slice(0, 5);
    return { publishedCount: published.length, passRate, toppers };
  }, [results]);

  const pendingRequests = useMemo(
    () => accessRequests.filter((r) => r.status === 'pending'),
    [accessRequests]
  );

  const handlePublishNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await saveNotice(
        {
          title: noticeTitle,
          category: noticeCategory,
          badge: noticeBadge,
          content: noticeContent,
          dateLabel: noticeDateLabel,
          isPinned: noticePinned,
        },
        currentUser
      );
      setNoticeTitle('');
      setNoticeContent('');
      setFeedback('Notice published to School Notice Board & Homepage.');
      await onRefreshData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not publish notice.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteNotice = async (id: string) => {
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await removeNotice(id);
      setFeedback('Notice deleted.');
      await onRefreshData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete notice.');
    } finally {
      setBusy(false);
    }
  };

  const handleStudentsJsonUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    setProvisionProgress('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) {
        throw new Error('JSON file must contain an array of student objects.');
      }
      const normalized = parsed
        .map((row, idx) => normalizeRawStudentJson(row as Record<string, unknown>, idx))
        .filter((item): item is StudentRecord => item !== null);
      if (normalized.length === 0) {
        throw new Error('No valid student records found in the JSON file.');
      }
      const res = await bulkImportStudents(normalized, teachers.length);

      let loginCount = 0;
      if (provisionLoginsOnImport) {
        const seen = new Set<string>();
        const rawList = parsed as Record<string, unknown>[];
        for (let i = 0; i < rawList.length; i += 1) {
          const stu = normalizeRawStudentJson(rawList[i], i);
          if (!stu || seen.has(stu.studentId)) continue;
          seen.add(stu.studentId);
          const rawPwd = String(rawList[i].Password ?? rawList[i].password ?? '').trim();
          const pwd =
            rawPwd.length >= 6
              ? rawPwd
              : `Std@${stu.studentId.slice(-4).padStart(4, '0')}`;
          setProvisionProgress(`Provisioning student login ${loginCount + 1}/${res.imported}...`);
          await provisionUmsLoginAccount({
            role: 'student',
            schoolId: stu.studentId,
            password: pwd,
            displayName: stu.name,
            className: stu.className,
            aliasId:
              stu.admissionNo && stu.admissionNo !== stu.studentId ? stu.admissionNo : undefined,
          });
          loginCount += 1;
        }
      }

      setProvisionProgress('');
      await onRefreshData();
      setFeedback(
        `Imported ${res.imported} unique students (${res.skippedDuplicates} duplicates skipped)${
          provisionLoginsOnImport ? ` & provisioned ${loginCount} UMS ID+Password logins.` : '.'
        }`
      );
    } catch (err) {
      setProvisionProgress('');
      const msg = err instanceof Error ? err.message : 'Failed to import students JSON.';
      setErrorMsg(
        msg === 'EMAIL_PASSWORD_DISABLED'
          ? 'Student roster saved, but Email/Password sign-in is disabled in Firebase Console. Enable it in Authentication → Sign-in method, then re-run or create logins.'
          : msg
      );
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleTeachersJsonUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    setProvisionProgress('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) {
        throw new Error('JSON file must contain an array of teacher objects.');
      }
      const rawList = parsed as Record<string, unknown>[];
      const count = await bulkImportTeachers(rawList);

      let loginCount = 0;
      if (provisionLoginsOnImport) {
        const seen = new Set<string>();
        for (const row of rawList) {
          const tid = String(row['User ID'] ?? row.teacherId ?? row.userId ?? row.id ?? '').trim();
          const name = String(row.Name ?? row.name ?? row['Teacher / Staff Name'] ?? '').trim();
          const mobile = String(row['Mobile No'] ?? row.mobile ?? '').trim();
          if (!tid || !name || seen.has(tid)) continue;
          seen.add(tid);
          const rawPwd = String(row.Password ?? row.password ?? '').trim();
          const pwd =
            rawPwd.length >= 6
              ? rawPwd
              : `Teach@${(mobile || tid).slice(-4).padStart(4, '0')}`;
          setProvisionProgress(`Provisioning teacher login ${loginCount + 1}/${count}...`);
          await provisionUmsLoginAccount({
            role: 'teacher',
            schoolId: tid,
            password: pwd,
            displayName: name,
            className: 'Pending',
            aliasId: mobile,
          });
          loginCount += 1;
        }
      }

      setProvisionProgress('');
      await Promise.all([loadAdminCollections(), onRefreshData()]);
      setFeedback(
        `Imported ${count} teachers & synced Public Faculty Directory${
          provisionLoginsOnImport ? ` + provisioned ${loginCount} UMS ID/Mobile logins.` : '.'
        }`
      );
    } catch (err) {
      setProvisionProgress('');
      const msg = err instanceof Error ? err.message : 'Failed to import teachers JSON.';
      setErrorMsg(
        msg === 'EMAIL_PASSWORD_DISABLED'
          ? 'Teacher roster saved, but Email/Password sign-in is disabled in Firebase Console. Enable it in Authentication → Sign-in method first.'
          : msg
      );
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleOfficialPdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    setProvisionProgress('Reading Official Credentials PDF...');

    try {
      const parsed = await parseOfficialCredentialsPdf(file);
      if (parsed.teachers.length === 0 && parsed.students.length === 0) {
        throw new Error(
          'Could not detect teacher or student credential rows in this PDF. Please upload the official GSSSS Kiyampur Login Credentials PDF.'
        );
      }

      setProvisionProgress(
        `Saving ${parsed.teachers.length} teachers & ${parsed.students.length} unique students to Firestore...`
      );

      if (parsed.teachers.length > 0) {
        await bulkImportTeachers(
          parsed.teachers.map((t) => ({
            teacherId: t.teacherId,
            sno: t.sno,
            name: t.name,
            designation: t.designation,
            subject: t.subject,
            mobile: t.mobile,
            postingStatus: t.postingStatus,
            assignedClasses: 'Pending',
          }))
        );
      }

      if (parsed.students.length > 0) {
        await bulkImportStudents(parsed.students, parsed.teachers.length || teachers.length);
      }

      let acctSummary = '';
      if (provisionLoginsOnImport) {
        const accounts: ProvisionUmsInput[] = [
          ...parsed.teachers.map((t) => ({
            role: 'teacher' as const,
            schoolId: t.teacherId,
            password: t.password,
            displayName: t.name,
            className: 'Pending',
            aliasId: t.mobile || undefined,
          })),
          ...parsed.students.map((s) => ({
            role: 'student' as const,
            schoolId: s.studentId,
            password: s.password,
            displayName: s.name,
            className: s.className,
            aliasId: s.admissionNo && s.admissionNo !== s.studentId ? s.admissionNo : undefined,
          })),
        ];

        const provRes = await provisionBulkUmsAccounts(accounts, (done, total, currentName) => {
          setProvisionProgress(`Activating Firebase UMS login ${done}/${total}: ${currentName}`);
        });
        acctSummary = ` • Auth logins ready: ${provRes.created} created, ${provRes.synced} synced${
          provRes.skippedMismatch > 0 ? `, ${provRes.skippedMismatch} skipped` : ''
        }.`;
      }

      setProvisionProgress('');
      await Promise.all([loadAdminCollections(), onRefreshData()]);
      setFeedback(
        `PDF Import Complete: ${parsed.teachers.length} teachers & ${parsed.students.length} unique students saved (${parsed.skippedDuplicateStudents} duplicate rows skipped)${acctSummary}`
      );
    } catch (err) {
      setProvisionProgress('');
      const msg = err instanceof Error ? err.message : 'Failed to parse or import PDF.';
      setErrorMsg(
        msg === 'EMAIL_PASSWORD_DISABLED'
          ? 'Roster saved to Firestore, but Email/Password sign-in is disabled in Firebase Console. Enable it in Authentication → Sign-in method and re-import.'
          : msg
      );
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleSaveTeacherAllocation = async (teacher: TeacherRecord) => {
    const draft = teacherDrafts[teacher.teacherId] || {
      assignedClasses: 'Pending',
      subject: teacher.subject || '',
    };
    setSavingTeacherId(teacher.teacherId);
    setFeedback('');
    setErrorMsg('');
    try {
      const updated = await updateTeacherAssignment(teacher, {
        assignedClasses: draft.assignedClasses,
        subject: draft.subject,
      });
      setTeachers((prev) =>
        prev.map((item) => (item.teacherId === teacher.teacherId ? updated : item))
      );
      await onRefreshData();
      setFeedback(`Updated class & subject allocation for ${teacher.name}.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to update teacher allocation.'
      );
    } finally {
      setSavingTeacherId(null);
    }
  };

  const toggleTeacherDraftClass = (teacherId: string, cls: string) => {
    setTeacherDrafts((prev) => {
      const current = prev[teacherId] || { assignedClasses: 'Pending', subject: '' };
      const parsed = parseVerifiedTeacherClasses(current.assignedClasses);
      const nextSet = new Set<string>(parsed.classes);
      if (nextSet.has(cls)) {
        nextSet.delete(cls);
      } else {
        nextSet.add(cls);
      }
      const ordered = CLASS_OPTIONS.filter((c) => nextSet.has(c));
      return {
        ...prev,
        [teacherId]: {
          ...current,
          assignedClasses: ordered.length > 0 ? ordered.join(', ') : 'Pending',
        },
      };
    });
  };

  const setTeacherDraftPreset = (teacherId: string, preset: string) => {
    setTeacherDrafts((prev) => {
      const current = prev[teacherId] || { assignedClasses: 'Pending', subject: '' };
      return {
        ...prev,
        [teacherId]: { ...current, assignedClasses: preset },
      };
    });
  };

  const handleAddSingleStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await saveStudent({
        studentId: newStuId,
        sno: students.length + 1,
        name: newStuName,
        fatherName: newStuFather,
        motherName: '',
        dob: newStuDob,
        gender: '',
        className: newStuClass,
        section: newStuSection,
        stream: '',
        category: '',
        medium: '',
        admissionNo: newStuId,
        admissionDate: '',
        address: '',
        contactNo: newStuContact,
        linkedEmail: '',
        linkedUid: '',
      });
      setNewStuId('');
      setNewStuName('');
      setNewStuFather('');
      setNewStuDob('');
      setNewStuContact('');
      await onRefreshData();
      setFeedback(`Added student ${newStuName} to Firestore.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add student.');
    } finally {
      setBusy(false);
    }
  };

  const handleProvisionAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await provisionUmsLoginAccount({
        role: acctRole,
        schoolId: acctSchoolId,
        password: acctPassword,
        displayName: acctName,
        className: acctClass,
        aliasId: acctAlias,
      });
      setAcctSchoolId('');
      setAcctPassword('');
      setAcctName('');
      setAcctClass('');
      setAcctAlias('');
      await loadAdminCollections();
      setFeedback(`Provisioned UMS ID+Password login for ${acctRole.toUpperCase()} (${acctSchoolId}).`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to provision login account.';
      setErrorMsg(
        msg === 'EMAIL_PASSWORD_DISABLED'
          ? 'Email/Password sign-in is not enabled yet in Firebase Console. Click the setup link below to enable it in 1 click.'
          : msg
      );
    } finally {
      setBusy(false);
    }
  };

  const handleApproveRequest = async (req: AccessRequest) => {
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await approveAccessRequest(req, currentUser);
      await loadAdminCollections();
      setFeedback(`Approved ${req.displayName} as ${req.requestedRole} (ID: ${req.schoolId}).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to approve request.');
    } finally {
      setBusy(false);
    }
  };

  const handleRejectRequest = async (uid: string) => {
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await rejectAccessRequest(uid);
      await loadAdminCollections();
      setFeedback('Access request rejected.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to reject request.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Principal Header Banner */}
      <section className="rounded-3xl bg-gradient-to-r from-[#0A2540] via-[#0F4C81] to-[#1E6FB8] p-6 sm:p-8 text-white shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-lg text-amber-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              Principal / Head of School Administration
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-black">
              {SCHOOL_INFO.shortName} Control Center
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-blue-100">
              Signed in as {currentUser.displayName} ({currentUser.email}) • UDISE {SCHOOL_INFO.udiseCode}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['overview', 'Overview & Analytics'],
                ['faculty', `Faculty & Classes (${teachers.length})`],
                ['notices', 'Notices Manager'],
                ['roster', 'PDF & Roster Import'],
                ['access', `User Access (${pendingRequests.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                  subTab === id
                    ? 'bg-white text-[#0F4C81] shadow-sm'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {feedback && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">
          {errorMsg}
        </div>
      )}

      {provisionProgress && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-bold text-[#0F4C81]">
          {provisionProgress}
        </div>
      )}

      {(students.length === 0 ||
        teachers.length < 20 ||
        teachers.some((t) => t.name === t.subject)) && (
        <div className="rounded-3xl border-2 border-amber-300 bg-amber-50 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="text-sm font-black text-amber-950 flex items-center gap-2">
              <FileText className="w-4 h-4 text-amber-700" />
              <span>
                {students.length === 0 || teachers.length === 0
                  ? 'Firebase Roster Empty — Import Your Official Credentials PDF in 1 Click'
                  : 'Teacher Roster Incomplete — Re-Upload Official Credentials PDF to Sync All 20 Teachers'}
              </span>
            </div>
            <p className="text-xs text-amber-900 leading-relaxed">
              Your Firestore database currently has <strong>{teachers.length} teachers</strong> and{' '}
              <strong>{students.length} students</strong>. Select your{' '}
              <code className="bg-white/80 px-1.5 py-0.5 rounded font-mono">
                GSSSS_Kiyampur_Official_Login_Credentials.pdf
              </code>{' '}
              to sync all 20 teachers &amp; 293 students + activate their ID &amp; Password logins in Firebase right now.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 bg-[#0F4C81] hover:bg-[#0A3357] text-white text-xs font-bold px-4 py-3 rounded-xl cursor-pointer shadow-xs transition shrink-0">
            <CloudUpload className="w-4 h-4" />
            <span>{busy ? 'Importing...' : 'Upload Official Credentials PDF'}</span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              onChange={handleOfficialPdfUpload}
              className="hidden"
              disabled={busy}
            />
          </label>
        </div>
      )}

      {/* SUBTAB 1: OVERVIEW & ANALYTICS */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="text-[11px] font-bold uppercase text-slate-400">Firestore Students</div>
              <div className="mt-1 text-3xl font-black text-[#0F4C81]">{students.length}</div>
              <div className="text-[11px] text-slate-500 mt-1">Deduplicated active records</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="text-[11px] font-bold uppercase text-slate-400">Faculty Records</div>
              <div className="mt-1 text-3xl font-black text-[#0F4C81]">{teachers.length}</div>
              <div className="text-[11px] text-slate-500 mt-1">
                {
                  teachers.filter(
                    (t) => parseVerifiedTeacherClasses(t.assignedClasses).status === 'verified'
                  ).length
                }{' '}
                verified with class allocation
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="text-[11px] font-bold uppercase text-slate-400">Published Results</div>
              <div className="mt-1 text-3xl font-black text-emerald-700">
                {analytics.publishedCount}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Marksheets live for students</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="text-[11px] font-bold uppercase text-slate-400">Overall Pass Rate</div>
              <div className="mt-1 text-3xl font-black text-amber-600">
                {analytics.publishedCount > 0 ? `${analytics.passRate}%` : '—'}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {analytics.publishedCount > 0 ? 'Across published exams' : 'No results published yet'}
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Class Distribution */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
              <h3 className="text-base font-extrabold text-[#0F4C81] flex items-center gap-2">
                <Users className="w-5 h-5" />
                <span>Class-Wise Student Distribution (Firestore)</span>
              </h3>
              <div className="space-y-3">
                {CLASS_OPTIONS.map((cls) => {
                  const count = classCounts[cls] || 0;
                  const pct = students.length ? Math.round((count / students.length) * 100) : 0;
                  return (
                    <div key={cls} className="space-y-1">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-slate-700">{CLASS_LABELS[cls]}</span>
                        <span className="text-[#0F4C81] font-mono">{count} students</span>
                      </div>
                      <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#0F4C81] rounded-full transition-all"
                          style={{ width: `${Math.max(count > 0 ? 6 : 0, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Top Performers */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
              <h3 className="text-base font-extrabold text-[#0F4C81] flex items-center gap-2">
                <Award className="w-5 h-5" />
                <span>Top Scorers (Published Marksheets)</span>
              </h3>
              {analytics.toppers.length === 0 ? (
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center text-xs text-slate-500">
                  No published exam results yet. Switch to <strong>Teacher Mode</strong> in the top navigation to upload marks!
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {analytics.toppers.map((res, idx) => (
                    <div
                      key={res.resultId}
                      className="py-2.5 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-black text-[#0F4C81] mr-2">#{idx + 1}</span>
                        <strong className="text-slate-900">{res.studentName}</strong>
                        <span className="text-slate-500 ml-2">
                          ({res.className} • {res.examLabel})
                        </span>
                      </div>
                      <span className="font-mono font-bold bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-lg">
                        {res.percentage}% ({res.grade})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Cloudflare Deployment Guide */}
          <div className="bg-white rounded-3xl border border-blue-200 p-6 shadow-xs space-y-2">
            <h3 className="text-sm font-extrabold text-[#0F4C81] flex items-center gap-2">
              <Globe className="w-4 h-4" />
              <span>Live Production Portal (Cloudflare)</span>
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Live URL:{' '}
              <a
                href={SCHOOL_INFO.portalUrl}
                target="_blank"
                rel="noreferrer"
                className="font-bold text-[#0F4C81] underline"
              >
                {SCHOOL_INFO.portalUrl}
              </a>
              . ID &amp; Password authentication works automatically across both local preview and{' '}
              <code className="bg-slate-100 px-1.5 py-0.5 rounded">school-management-kiyampur.schoolportal.workers.dev</code>{' '}
              without needing Google OAuth Authorized Domain allowlisting.
            </p>
          </div>
        </div>
      )}

      {/* SUBTAB: FACULTY VERIFICATION & CLASS ALLOCATION */}
      {subTab === 'faculty' && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-2">
            <h3 className="text-base font-extrabold text-[#0F4C81] flex items-center gap-2">
              <Users className="w-5 h-5" />
              <span>Teacher Class &amp; In-Charge Verification ({teachers.length} Staff)</span>
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Teachers marked <strong>Pending Verification</strong> cannot open unverified class rosters or upload marks until you assign their exact classes or role below.
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3">#</th>
                    <th className="py-3 px-3">Teacher / Staff</th>
                    <th className="py-3 px-3">Subject</th>
                    <th className="py-3 px-3">Current Status</th>
                    <th className="py-3 px-3">Assign Teaching Classes / Role</th>
                    <th className="py-3 px-3 text-right">Save</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teachers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        No teachers imported in Firestore yet.
                      </td>
                    </tr>
                  ) : (
                    teachers.map((t) => {
                      const savedParsed = parseVerifiedTeacherClasses(t.assignedClasses);
                      const draft = teacherDrafts[t.teacherId] || {
                        assignedClasses: 'Pending',
                        subject: t.subject || '',
                      };
                      const draftParsed = parseVerifiedTeacherClasses(draft.assignedClasses);

                      return (
                        <tr key={t.teacherId} className="hover:bg-slate-50/70 align-top">
                          <td className="py-3 px-3 font-mono text-slate-500">{t.sno}</td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-900">{t.name}</div>
                            <div className="text-[10px] text-slate-500">
                              {t.designation} • ID: <span className="font-mono">{t.teacherId}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3 min-w-[160px]">
                            <input
                              type="text"
                              value={draft.subject}
                              onChange={(e) =>
                                setTeacherDrafts((prev) => ({
                                  ...prev,
                                  [t.teacherId]: {
                                    ...draft,
                                    subject: e.target.value,
                                  },
                                }))
                              }
                              placeholder="Subject / Wing"
                              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                            />
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-block text-[10px] font-bold px-2.5 py-1 rounded-lg ${
                                savedParsed.status === 'verified'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : savedParsed.status === 'non_teaching'
                                    ? 'bg-slate-200 text-slate-700'
                                    : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {savedParsed.label}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex flex-wrap gap-1.5">
                              {CLASS_OPTIONS.map((cls) => {
                                const selected = draftParsed.classes.includes(cls);
                                return (
                                  <button
                                    key={cls}
                                    type="button"
                                    onClick={() => toggleTeacherDraftClass(t.teacherId, cls)}
                                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                                      selected
                                        ? 'bg-[#0F4C81] text-white border-[#0F4C81]'
                                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                                    }`}
                                  >
                                    {cls}
                                  </button>
                                );
                              })}
                              <button
                                type="button"
                                onClick={() =>
                                  setTeacherDraftPreset(t.teacherId, CLASS_OPTIONS.join(', '))
                                }
                                className="px-2 py-1 rounded-lg text-[10px] font-bold border border-blue-200 bg-blue-50 text-[#0F4C81] hover:bg-blue-100"
                              >
                                All (6–12)
                              </button>
                              <button
                                type="button"
                                onClick={() => setTeacherDraftPreset(t.teacherId, 'Non-Teaching')}
                                className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${
                                  draftParsed.status === 'non_teaching'
                                    ? 'bg-slate-800 text-white border-slate-800'
                                    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                                }`}
                              >
                                Non-Teaching
                              </button>
                              <button
                                type="button"
                                onClick={() => setTeacherDraftPreset(t.teacherId, 'Pending')}
                                className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${
                                  draftParsed.status === 'pending'
                                    ? 'bg-amber-500 text-white border-amber-500'
                                    : 'bg-white text-amber-700 border-amber-200 hover:bg-amber-50'
                                }`}
                              >
                                Pending
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right">
                            <button
                              type="button"
                              disabled={savingTeacherId === t.teacherId}
                              onClick={() => handleSaveTeacherAllocation(t)}
                              className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg transition"
                            >
                              {savingTeacherId === t.teacherId ? 'Saving...' : 'Save'}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: NOTICES MANAGER */}
      {subTab === 'notices' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form
            onSubmit={handlePublishNotice}
            className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4"
          >
            <h3 className="text-base font-extrabold text-[#0F4C81] flex items-center gap-2">
              <Bell className="w-5 h-5" />
              <span>Publish New School Notice</span>
            </h3>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Notice Title</label>
              <input
                type="text"
                required
                value={noticeTitle}
                onChange={(e) => setNoticeTitle(e.target.value)}
                placeholder="e.g. PSEB Class 10th & 12th Date Sheet 2026"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                <input
                  type="text"
                  required
                  value={noticeCategory}
                  onChange={(e) => setNoticeCategory(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Badge</label>
                <input
                  type="text"
                  required
                  value={noticeBadge}
                  onChange={(e) => setNoticeBadge(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Date Label</label>
                <input
                  type="text"
                  required
                  value={noticeDateLabel}
                  onChange={(e) => setNoticeDateLabel(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Notice Content</label>
              <textarea
                rows={4}
                required
                value={noticeContent}
                onChange={(e) => setNoticeContent(e.target.value)}
                placeholder="Write complete announcement details for students and parents..."
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={noticePinned}
                onChange={(e) => setNoticePinned(e.target.checked)}
                className="rounded border-slate-300 text-[#0F4C81]"
              />
              <span>Pin to top of Notice Board</span>
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full bg-[#0F4C81] hover:bg-[#0A3357] text-white font-bold py-2.5 rounded-xl text-xs transition"
            >
              {busy ? 'Publishing...' : 'Publish Notice Live'}
            </button>
          </form>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h3 className="text-base font-extrabold text-[#0F4C81]">
              Active Notices ({notices.length})
            </h3>
            <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
              {notices.map((n) => (
                <div
                  key={n.noticeId}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[10px]">
                      <span className="bg-blue-100 text-[#0F4C81] font-bold px-2 py-0.5 rounded">
                        {n.badge}
                      </span>
                      <span className="font-mono text-slate-500">{n.dateLabel}</span>
                    </div>
                    {n.authorUid !== 'system' && (
                      <button
                        type="button"
                        onClick={() => handleDeleteNotice(n.noticeId)}
                        className="text-slate-400 hover:text-red-600 p-1"
                        title="Delete notice"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <h4 className="text-xs font-extrabold text-slate-900">{n.title}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">{n.content}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 3: ROSTER & JSON IMPORT */}
      {subTab === 'roster' && (
        <div className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            {/* Bulk PDF & JSON Importer */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
              <h3 className="text-base font-extrabold text-[#0F4C81] flex items-center gap-2">
                <CloudUpload className="w-5 h-5" />
                <span>Import Official PDF or Local JSON Roster to Firestore</span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Upload your <code className="bg-slate-100 px-1 rounded">Official Login Credentials.pdf</code> (recommended — imports all 20 Teachers + 293 unique Students + Passwords in 1 step) OR upload <code className="bg-slate-100 px-1 rounded">students.json</code> / <code className="bg-slate-100 px-1 rounded">teachers.json</code>.
              </p>

              <label className="block border-2 border-dashed border-emerald-300 hover:border-emerald-600 rounded-2xl p-4 text-center cursor-pointer bg-emerald-50/50 transition">
                <span className="inline-flex items-center gap-2 text-xs font-black text-emerald-900">
                  <FileText className="w-4 h-4" />
                  <span>Upload Official Credentials PDF (*.pdf) — All Teachers & Students</span>
                </span>
                <span className="block text-[11px] text-emerald-700 mt-1">
                  Automatically deduplicates duplicate IDs & activates Teach@XXXX / Std@XXXX logins
                </span>
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleOfficialPdfUpload}
                  className="hidden"
                  disabled={busy}
                />
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={provisionLoginsOnImport}
                  onChange={(e) => setProvisionLoginsOnImport(e.target.checked)}
                  className="rounded border-slate-300 text-[#0F4C81]"
                />
                <span>Automatically create UMS ID + Password Firebase logins from PDF / JSON</span>
              </label>

              {provisionProgress && (
                <div className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-2 text-xs font-bold text-[#0F4C81]">
                  {provisionProgress}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block border-2 border-dashed border-blue-200 hover:border-[#0F4C81] rounded-2xl p-4 text-center cursor-pointer bg-blue-50/40 transition">
                  <span className="block text-xs font-bold text-[#0F4C81]">
                    Upload students.json
                  </span>
                  <span className="block text-[10px] text-slate-500 mt-1">
                    Imports roster & Std@XXXX logins
                  </span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleStudentsJsonUpload}
                    className="hidden"
                    disabled={busy}
                  />
                </label>

                <label className="block border-2 border-dashed border-amber-200 hover:border-amber-600 rounded-2xl p-4 text-center cursor-pointer bg-amber-50/40 transition">
                  <span className="block text-xs font-bold text-amber-800">
                    Upload teachers.json
                  </span>
                  <span className="block text-[10px] text-slate-500 mt-1">
                    Syncs staff & Teach@XXXX logins
                  </span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleTeachersJsonUpload}
                    className="hidden"
                    disabled={busy}
                  />
                </label>
              </div>
            </div>

            {/* Add Single Student */}
            <form
              onSubmit={handleAddSingleStudent}
              className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-3"
            >
              <h3 className="text-base font-extrabold text-[#0F4C81] flex items-center gap-2">
                <Plus className="w-5 h-5" />
                <span>Add Individual Student</span>
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={newStuId}
                  onChange={(e) => setNewStuId(e.target.value)}
                  placeholder="Student ID (e.g. 12157106)"
                  className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono"
                />
                <input
                  type="text"
                  required
                  value={newStuName}
                  onChange={(e) => setNewStuName(e.target.value)}
                  placeholder="Student Full Name"
                  className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={newStuFather}
                  onChange={(e) => setNewStuFather(e.target.value)}
                  placeholder="Father's Name"
                  className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs"
                />
                <div className="flex gap-2">
                  <select
                    value={newStuClass}
                    onChange={(e) => setNewStuClass(e.target.value)}
                    className="flex-1 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold"
                  >
                    {CLASS_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newStuSection}
                    onChange={(e) => setNewStuSection(e.target.value)}
                    placeholder="Sec"
                    className="w-14 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 text-xs text-center"
                  />
                </div>
                <input
                  type="text"
                  value={newStuDob}
                  onChange={(e) => setNewStuDob(e.target.value)}
                  placeholder="DOB (e.g. 27-Jun-2015)"
                  className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={newStuContact}
                  onChange={(e) => setNewStuContact(e.target.value)}
                  placeholder="Contact No"
                  className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full bg-[#0F4C81] hover:bg-[#0A3357] text-white font-bold py-2.5 rounded-xl text-xs transition"
              >
                Save Student to Firestore
              </button>
            </form>
          </div>

          {/* Roster Table */}
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-[#0F4C81]">
                Firestore Student Directory ({students.length})
              </h4>
            </div>
            <div className="overflow-x-auto max-h-[380px]">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-600 uppercase text-[10px] font-bold sticky top-0">
                  <tr>
                    <th className="py-2.5 px-4">Student ID</th>
                    <th className="py-2.5 px-4">Name</th>
                    <th className="py-2.5 px-4">Father's Name</th>
                    <th className="py-2.5 px-4">Class</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.slice(0, 100).map((stu) => (
                    <tr key={stu.studentId} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono font-bold text-[#0F4C81]">
                        {stu.studentId}
                      </td>
                      <td className="py-2.5 px-4 font-bold text-slate-900">{stu.name}</td>
                      <td className="py-2.5 px-4 text-slate-600">{stu.fatherName || '—'}</td>
                      <td className="py-2.5 px-4">
                        {stu.className} ({stu.section || 'A'})
                      </td>
                      <td className="py-2.5 px-4 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => onPreviewStudent(stu)}
                          className="text-[#0F4C81] font-bold hover:underline"
                        >
                          Preview Portal
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await removeStudent(stu.studentId);
                            await onRefreshData();
                          }}
                          className="text-red-500 hover:text-red-700"
                          title="Delete student"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {students.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        No students in Firestore yet. Upload the Official Credentials PDF or students.json above.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 4: UMS ID + PASSWORD PROVISIONING */}
      {subTab === 'access' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleProvisionAccount}
            className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4"
          >
            <h3 className="text-base font-extrabold text-[#0F4C81] flex items-center gap-2">
              <KeyRound className="w-5 h-5" />
              <span>Create UMS Login (School ID + Password)</span>
            </h3>
            <p className="text-xs text-slate-500">
              Create individual Student, Teacher, or Principal ID + Password accounts for the UMS login portal.
            </p>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={acctRole}
                  onChange={(e) =>
                    setAcctRole(e.target.value as 'teacher' | 'student' | 'principal')
                  }
                  className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2.5 text-xs font-bold"
                >
                  <option value="student">Student</option>
                  <option value="teacher">Teacher / Staff</option>
                  <option value="principal">Principal / Admin</option>
                </select>
                <input
                  type="text"
                  required
                  value={acctSchoolId}
                  onChange={(e) => setAcctSchoolId(e.target.value)}
                  placeholder="ID (e.g. 12157106 or PRINCIPAL)"
                  className="bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={acctName}
                  onChange={(e) => setAcctName(e.target.value)}
                  placeholder="Full Name"
                  className="bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs"
                />
                <input
                  type="text"
                  required
                  minLength={6}
                  value={acctPassword}
                  onChange={(e) => setAcctPassword(e.target.value)}
                  placeholder="Password (min 6 chars, e.g. Std@7106)"
                  className="bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={acctClass}
                  onChange={(e) => setAcctClass(e.target.value)}
                  placeholder="Class (e.g. 10th or All)"
                  className="bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs"
                />
                <input
                  type="text"
                  value={acctAlias}
                  onChange={(e) => setAcctAlias(e.target.value)}
                  placeholder="Mobile Alias (optional for Teacher)"
                  className="bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-mono"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 bg-[#0F4C81] hover:bg-[#0A3357] text-white font-bold py-2.5 rounded-xl text-xs transition"
            >
              <UserPlus className="w-4 h-4" />
              <span>Create / Activate UMS Account</span>
            </button>

            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-1.5">
              <div className="font-bold">Required 1-Time Firebase Setting (Free, No Credit Card):</div>
              <p className="leading-relaxed">
                To enable ID + Password login for all students & teachers, open{' '}
                <a
                  href={`https://console.firebase.google.com/project/${getFirebaseProjectId()}/authentication/providers`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold underline text-[#0F4C81]"
                >
                  Firebase Console → Authentication → Sign-in method
                </a>{' '}
                and turn <strong>Email/Password</strong> ON.
              </p>
            </div>
          </form>

          {/* Pending Requests */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h3 className="text-base font-extrabold text-[#0F4C81]">
              Pending Verification Requests ({pendingRequests.length})
            </h3>
            {pendingRequests.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center text-xs text-slate-500">
                No pending requests. Students and Teachers provisioned via JSON or the form on the left can sign in directly with their School ID and Password.
              </div>
            ) : (
              <div className="space-y-3">
                {pendingRequests.map((req) => (
                  <div
                    key={req.uid}
                    className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-extrabold text-slate-900">
                          {req.displayName} ({req.requestedRole.toUpperCase()})
                        </div>
                        <div className="text-[11px] text-slate-600">{req.email}</div>
                        <div className="text-[11px] font-mono text-[#0F4C81] mt-1">
                          Claimed ID: {req.schoolId} • Verification: {req.verificationHint}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleApproveRequest(req)}
                          disabled={busy}
                          className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRejectRequest(req.uid)}
                          disabled={busy}
                          className="inline-flex items-center gap-1 bg-red-100 hover:bg-red-200 text-red-700 text-[11px] font-bold px-2.5 py-1.5 rounded-lg"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
