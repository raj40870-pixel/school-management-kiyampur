import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  FileSpreadsheet,
  GraduationCap,
  Save,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  CLASS_LABELS,
  CLASS_OPTIONS,
  parseVerifiedTeacherClasses,
} from '../data/schoolDefaults';
import {
  fetchAttendanceByClassDate,
  fetchTeacherById,
  saveAttendanceBatch,
} from '../services/schoolService';
import {
  AttendanceStatus,
  StudentRecord,
  TeacherRecord,
  UserAccount,
} from '../types/school';
import { TeacherMarksManager } from './TeacherMarksManager';

interface TeacherWorkstationProps {
  currentUser: UserAccount;
  students: StudentRecord[];
}

const ATTENDANCE_STATUSES: {
  value: AttendanceStatus;
  label: string;
  shortLabel: string;
  color: string;
}[] = [
  { value: 'Present', label: 'Present', shortLabel: 'P', color: 'bg-emerald-600 text-white' },
  { value: 'Absent', label: 'Absent', shortLabel: 'A', color: 'bg-red-600 text-white' },
  { value: 'Leave', label: 'Leave', shortLabel: 'L', color: 'bg-amber-500 text-white' },
];

export const TeacherWorkstation: React.FC<TeacherWorkstationProps> = ({
  currentUser,
  students,
}) => {
  const isPrincipalOverride = currentUser.role === 'principal';

  const [teacherProfile, setTeacherProfile] = useState<TeacherRecord | null>(null);
  const [profileLoading, setProfileLoading] = useState(!isPrincipalOverride);
  const [workTab, setWorkTab] = useState<'marks' | 'roster'>('marks');
  const [selectedClass, setSelectedClass] = useState<string>('10th');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudentProfile, setSelectedStudentProfile] = useState<StudentRecord | null>(null);

  // Optional Daily Attendance State
  const [attendanceDate, setAttendanceDate] = useState(() => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  });
  const [attendanceRecords, setAttendanceRecords] = useState<Record<string, AttendanceStatus>>({});
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceSaving, setAttendanceSaving] = useState(false);
  const [attendanceMessage, setAttendanceMessage] = useState('');
  const [attendanceError, setAttendanceError] = useState('');

  useEffect(() => {
    if (isPrincipalOverride) {
      setProfileLoading(false);
      return;
    }
    let active = true;
    setProfileLoading(true);
    fetchTeacherById(currentUser.schoolId)
      .then((rec) => {
        if (active) setTeacherProfile(rec);
      })
      .catch(() => {
        if (active) setTeacherProfile(null);
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentUser.schoolId, isPrincipalOverride]);

  const assignment = useMemo(() => {
    if (isPrincipalOverride) {
      return {
        status: 'verified' as const,
        classes: [...CLASS_OPTIONS],
        label: 'Principal Full Access (All Classes)',
      };
    }
    return parseVerifiedTeacherClasses(teacherProfile?.assignedClasses);
  }, [isPrincipalOverride, teacherProfile]);

  const allowedClasses = assignment.classes;

  useEffect(() => {
    if (allowedClasses.length > 0 && !allowedClasses.includes(selectedClass)) {
      setSelectedClass(allowedClasses[0]);
    }
  }, [allowedClasses, selectedClass]);

  const filteredStudents = useMemo(() => {
    if (assignment.status !== 'verified') return [];
    return students.filter((s) => {
      if (!allowedClasses.includes(s.className)) return false;
      if (selectedClass !== 'All' && s.className !== selectedClass) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        s.name.toLowerCase().includes(q) ||
        s.studentId.toLowerCase().includes(q) ||
        s.fatherName.toLowerCase().includes(q) ||
        s.contactNo.includes(q)
      );
    });
  }, [students, assignment.status, allowedClasses, selectedClass, searchQuery]);

  useEffect(() => {
    if (assignment.status !== 'verified' || workTab !== 'roster' || !attendanceDate) return;
    let active = true;
    setAttendanceLoading(true);
    setAttendanceError('');
    setAttendanceMessage('');
    fetchAttendanceByClassDate(attendanceDate, selectedClass)
      .then((records) => {
        if (active) setAttendanceRecords(records);
      })
      .catch((err) => {
        if (active) setAttendanceError(err instanceof Error ? err.message : 'Could not load attendance.');
      })
      .finally(() => {
        if (active) setAttendanceLoading(false);
      });
    return () => {
      active = false;
    };
  }, [assignment.status, workTab, attendanceDate, selectedClass]);

  const handleSaveAttendance = async () => {
    if (selectedClass === 'All') {
      setAttendanceError('Select a specific class before saving attendance.');
      return;
    }
    const entries = filteredStudents
      .filter((s) => attendanceRecords[s.studentId])
      .map((s) => ({ studentId: s.studentId, status: attendanceRecords[s.studentId] }));
    if (entries.length === 0) {
      setAttendanceError('Mark P / A / L for at least one student first.');
      return;
    }
    setAttendanceSaving(true);
    setAttendanceError('');
    setAttendanceMessage('');
    try {
      const savedCount = await saveAttendanceBatch(
        attendanceDate,
        selectedClass,
        entries,
        currentUser
      );
      setAttendanceMessage(`Saved attendance for ${savedCount} students (${selectedClass}).`);
    } catch (err) {
      setAttendanceError(err instanceof Error ? err.message : 'Could not save attendance.');
    } finally {
      setAttendanceSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Teacher Header Banner */}
      <div className="bg-[#0F4C81] text-white p-6 rounded-3xl shadow-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center border border-amber-300">
            <GraduationCap className="w-6 h-6 text-amber-300" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-200">
              Teacher & Faculty Workstation
            </p>
            <h2 className="text-xl sm:text-2xl font-black">{currentUser.displayName}</h2>
            <p className="text-xs text-blue-100">
              ID: {currentUser.schoolId}
              {teacherProfile?.designation ? ` • ${teacherProfile.designation}` : ''}
              {teacherProfile?.subject ? ` (${teacherProfile.subject})` : ''}
              {' • '}
              <span className="font-bold text-amber-200">{assignment.label}</span>
            </p>
          </div>
        </div>

        {assignment.status === 'verified' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWorkTab('marks')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
                workTab === 'marks'
                  ? 'bg-white text-[#0F4C81] shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4" />
              Marks Upload
            </button>
            <button
              type="button"
              onClick={() => setWorkTab('roster')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
                workTab === 'roster'
                  ? 'bg-white text-[#0F4C81] shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Users className="w-4 h-4" />
              Students & Attendance
            </button>
          </div>
        )}
      </div>

      {profileLoading ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Verifying your assigned classes &amp; faculty role...
        </div>
      ) : assignment.status === 'pending' ? (
        <div className="bg-white rounded-3xl border-2 border-amber-300 p-6 sm:p-8 shadow-xs space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700">
                Verification Pending
              </span>
              <h3 className="text-lg font-black text-slate-900">
                Class &amp; Subject Allocation Pending Principal Verification
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-2xl">
                Your staff login is active, but the Principal Office has not confirmed which class(es) or section you teach or act as Class In-Charge for yet. To keep student marksheets and class rosters accurate, class data is hidden until your allocation is confirmed.
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-4 gap-3 pt-2 text-xs">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Staff Name</span>
              <strong className="text-slate-900">{teacherProfile?.name || currentUser.displayName}</strong>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Staff ID</span>
              <strong className="font-mono text-[#0F4C81]">{currentUser.schoolId}</strong>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Designation</span>
              <strong className="text-slate-900">{teacherProfile?.designation || '—'}</strong>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Registered Subject</span>
              <strong className="text-slate-900">{teacherProfile?.subject || '—'}</strong>
            </div>
          </div>
        </div>
      ) : assignment.status === 'non_teaching' ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-[#0F4C81] font-extrabold text-base">
            <ShieldCheck className="w-5 h-5" />
            <span>Non-Teaching / Administrative Staff Account</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-2xl">
            Your account is registered under <strong>{teacherProfile?.designation || 'Administrative Staff'}</strong> ({teacherProfile?.subject || 'School Office'}). Classroom marksheets and daily class attendance are reserved for verified Class &amp; Subject Teachers.
          </p>
        </div>
      ) : workTab === 'marks' ? (
        <TeacherMarksManager
          students={students}
          currentUser={currentUser}
          allowedClasses={allowedClasses}
        />
      ) : (
        <div className="space-y-5">
          {/* Roster & Attendance Filter Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="grid sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                  Assigned Class
                </label>
                <select
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold"
                >
                  {allowedClasses.length > 1 && <option value="All">All Assigned Classes</option>}
                  {allowedClasses.map((c) => (
                    <option key={c} value={c}>
                      {CLASS_LABELS[c] || c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                  Search Student
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Name, ID, Father's name..."
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                  <Calendar className="w-3 h-3 inline mr-1" />
                  Attendance Date (Optional)
                </label>
                <input
                  type="date"
                  value={attendanceDate}
                  onChange={(e) => setAttendanceDate(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <button
                  type="button"
                  onClick={handleSaveAttendance}
                  disabled={attendanceSaving || selectedClass === 'All'}
                  className="w-full inline-flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold py-2 px-4 rounded-xl text-xs transition"
                >
                  <Save className="w-4 h-4" />
                  {attendanceSaving ? 'Saving...' : 'Save Attendance'}
                </button>
              </div>
            </div>

            {attendanceMessage && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-bold text-emerald-800">
                {attendanceMessage}
              </div>
            )}
            {attendanceError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2 text-xs font-bold text-red-700">
                {attendanceError}
              </div>
            )}
          </div>

          {/* Student Roster Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3">Student ID</th>
                    <th className="py-3 px-3">Student Name</th>
                    <th className="py-3 px-3">Father's Name</th>
                    <th className="py-3 px-3">Class</th>
                    <th className="py-3 px-3 text-center">Attendance</th>
                    <th className="py-3 px-3 text-center">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        No students matched your filter.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s) => (
                      <tr key={s.studentId} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-[#0F4C81]">
                          {s.studentId}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-900">{s.name}</td>
                        <td className="py-2.5 px-3 text-slate-600">{s.fatherName || '—'}</td>
                        <td className="py-2.5 px-3">
                          {s.className} ({s.section || 'A'})
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <div className="inline-flex gap-1">
                            {ATTENDANCE_STATUSES.map(({ value, shortLabel, color }) => {
                              const active = attendanceRecords[s.studentId] === value;
                              return (
                                <button
                                  key={value}
                                  type="button"
                                  disabled={selectedClass === 'All' || attendanceLoading}
                                  onClick={() =>
                                    setAttendanceRecords((prev) => ({
                                      ...prev,
                                      [s.studentId]: value,
                                    }))
                                  }
                                  className={`px-2 py-1 rounded text-[10px] font-bold disabled:opacity-40 ${
                                    active
                                      ? color
                                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                                  }`}
                                >
                                  {shortLabel}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => setSelectedStudentProfile(s)}
                            className="bg-[#0F4C81] hover:bg-[#0A3357] text-white text-[10px] font-bold px-2.5 py-1 rounded-lg transition"
                          >
                            View Profile
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="p-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 text-right">
              {filteredStudents.length} student records
            </div>
          </div>
        </div>
      )}

      {/* Student Profile Modal */}
      {selectedStudentProfile && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#0F4C81]">Student Profile</h3>
                <p className="text-xs text-slate-500 font-mono">
                  Student ID: {selectedStudentProfile.studentId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudentProfile(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              {[
                ['Student Name', selectedStudentProfile.name],
                [
                  'Class & Section',
                  `${CLASS_LABELS[selectedStudentProfile.className] || selectedStudentProfile.className} (${selectedStudentProfile.section || 'A'})`,
                ],
                ["Father's Name", selectedStudentProfile.fatherName],
                ["Mother's Name", selectedStudentProfile.motherName],
                ['Date of Birth', selectedStudentProfile.dob],
                ['Admission No', selectedStudentProfile.admissionNo],
                ['Contact No', selectedStudentProfile.contactNo],
                ['Medium', selectedStudentProfile.medium],
                ['Address', selectedStudentProfile.address],
              ].map(([label, val]) => (
                <div key={label} className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  <span className="text-slate-400 block text-[10px]">{label}</span>
                  <strong className="text-slate-800">{val || '—'}</strong>
                </div>
              ))}
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedStudentProfile(null)}
                className="bg-[#0F4C81] text-white px-4 py-2 rounded-xl text-xs font-bold"
              >
                Close Profile
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
