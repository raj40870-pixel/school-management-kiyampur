import React, { useEffect, useState } from 'react';
import { Award, Calendar, CheckCircle2, FileText, Printer, UserCheck } from 'lucide-react';
import { CLASS_LABELS, SCHOOL_INFO } from '../data/schoolDefaults';
import {
  fetchExamResultsForStudent,
  fetchStudentAttendanceForDate,
  fetchStudentById,
} from '../services/schoolService';
import { AttendanceStatus, ExamResult, StudentRecord, UserAccount } from '../types/school';
import { ReportCardModal } from './ReportCardModal';

interface StudentPortalProps {
  currentUser: UserAccount;
  previewStudent?: StudentRecord | null;
}

export const StudentPortal: React.FC<StudentPortalProps> = ({
  currentUser,
  previewStudent,
}) => {
  const targetStudentId = previewStudent?.studentId || currentUser.schoolId;
  const [student, setStudent] = useState<StudentRecord | null>(previewStudent || null);
  const [results, setResults] = useState<ExamResult[]>([]);
  const [selectedResult, setSelectedResult] = useState<ExamResult | null>(null);
  const [attendanceDate, setAttendanceDate] = useState(() => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  });
  const [todayAttendance, setTodayAttendance] = useState<AttendanceStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const loadStudentPortal = async () => {
      if (!targetStudentId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const [profileData, examData] = await Promise.all([
          previewStudent ? Promise.resolve(previewStudent) : fetchStudentById(targetStudentId),
          fetchExamResultsForStudent(targetStudentId),
        ]);
        if (!active) return;
        setStudent(profileData);
        setResults(examData);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load student portal.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadStudentPortal();
    return () => {
      active = false;
    };
  }, [targetStudentId, previewStudent]);

  useEffect(() => {
    let active = true;
    if (!targetStudentId || !attendanceDate) return;
    fetchStudentAttendanceForDate(targetStudentId, attendanceDate)
      .then((status) => {
        if (active) setTodayAttendance(status);
      })
      .catch(() => {
        if (active) setTodayAttendance(null);
      });
    return () => {
      active = false;
    };
  }, [targetStudentId, attendanceDate]);

  if (loading) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-sm text-slate-500">
        Loading your Student Portal & Report Cards...
      </div>
    );
  }

  if (!targetStudentId || !student) {
    return (
      <div className="bg-white rounded-3xl border border-amber-200 p-8 text-center space-y-2">
        <h3 className="text-lg font-extrabold text-[#0F4C81]">Student Record Not Linked</h3>
        <p className="text-xs text-slate-600 max-w-md mx-auto">
          Your Student ID ({targetStudentId || 'None'}) has not been found in the school roster yet. Contact your class teacher or Principal office.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="rounded-3xl bg-gradient-to-r from-[#0A2540] via-[#0F4C81] to-[#1E6FB8] p-6 sm:p-8 text-white shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-lg text-amber-200">
              <UserCheck className="w-3.5 h-3.5" />
              Verified Student Portal • {SCHOOL_INFO.session}
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-black">{student.name}</h2>
            <p className="mt-1 text-xs sm:text-sm text-blue-100">
              {CLASS_LABELS[student.className] || student.className}
              {student.section ? ` (${student.section})` : ''} • Student ID:{' '}
              <span className="font-mono font-bold text-white">{student.studentId}</span>
            </p>
          </div>

          <div className="bg-white/10 border border-white/20 rounded-2xl px-4 py-3 text-xs space-y-1">
            <div className="text-blue-200">Published Marksheets</div>
            <div className="text-2xl font-black">{results.length}</div>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 font-semibold">
          {error}
        </div>
      )}

      {/* Exam Results & Report Cards */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-lg font-extrabold text-[#0F4C81] flex items-center gap-2">
              <Award className="w-5 h-5" />
              <span>Examination Marks & Annual Report Cards</span>
            </h3>
            <p className="text-xs text-slate-500">
              Official marks uploaded by your subject & class teachers.
            </p>
          </div>
        </div>

        {results.length === 0 ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center space-y-2">
            <FileText className="w-8 h-8 text-amber-600 mx-auto" />
            <h4 className="text-sm font-bold text-amber-900">
              No marks published for your Student ID yet
            </h4>
            <p className="text-xs text-amber-800 max-w-md mx-auto">
              Once your teacher uploads and publishes Term-1, Pre-Board, or Final Exam marks, your complete marksheet and printable PDF will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid gap-5">
            {results.map((res) => (
              <div
                key={res.resultId}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="bg-[#0F4C81] text-white text-[10px] font-bold px-2.5 py-0.5 rounded-md">
                        {res.session}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-md ${
                          res.resultStatus === 'Pass'
                            ? 'bg-emerald-100 text-emerald-800'
                            : res.resultStatus === 'Compartment'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {res.resultStatus.toUpperCase()} • {res.percentage}% (Grade {res.grade})
                      </span>
                    </div>
                    <h4 className="text-base font-extrabold text-slate-900 mt-1.5">
                      {res.examLabel}
                    </h4>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedResult(res)}
                    className="inline-flex items-center gap-2 bg-[#0F4C81] hover:bg-[#0A3357] text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-xs transition"
                  >
                    <Printer className="w-4 h-4" />
                    View / Print Marksheet
                  </button>
                </div>

                {/* Subject Pills Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {res.subjects.map((sub) => (
                    <div
                      key={sub.name}
                      className="bg-white rounded-xl border border-slate-200 p-3 text-xs"
                    >
                      <div className="text-[11px] font-bold text-slate-500 truncate" title={sub.name}>
                        {sub.name}
                      </div>
                      <div className="mt-1 flex items-baseline justify-between">
                        <span className="text-base font-black text-[#0F4C81] font-mono">
                          {sub.obtained}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          /{sub.max} ({sub.grade})
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {res.remarks && (
                  <div className="text-xs text-slate-600 bg-white border border-slate-200 rounded-xl px-3.5 py-2.5">
                    <strong>Teacher Remarks:</strong> {res.remarks}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Attendance & Verified Profile */}
      <div className="grid md:grid-cols-3 gap-6">
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
          <h3 className="text-base font-extrabold text-[#0F4C81] flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            <span>Attendance Check</span>
          </h3>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              Select Date
            </label>
            <input
              type="date"
              value={attendanceDate}
              onChange={(e) => setAttendanceDate(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono"
            />
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-center">
            <span className="text-[10px] font-bold uppercase text-slate-400 block">Status</span>
            <span
              className={`text-lg font-black mt-1 inline-flex items-center gap-1.5 ${
                todayAttendance === 'Present'
                  ? 'text-emerald-700'
                  : todayAttendance === 'Absent'
                    ? 'text-red-700'
                    : todayAttendance === 'Leave'
                      ? 'text-amber-700'
                      : 'text-slate-500'
              }`}
            >
              {todayAttendance === 'Present' && <CheckCircle2 className="w-5 h-5" />}
              {todayAttendance || 'Not marked for this date'}
            </span>
          </div>
        </section>

        <section className="md:col-span-2 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
          <h3 className="text-base font-extrabold text-[#0F4C81]">My Student Profile</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            {[
              ["Father's Name", student.fatherName],
              ["Mother's Name", student.motherName],
              ['Date of Birth', student.dob],
              ['Admission No', student.admissionNo],
              ['Stream', student.stream],
              ['Medium', student.medium],
              ['Category', student.category],
              ['Contact No', student.contactNo],
              ['Address', student.address],
            ].map(([label, val]) => (
              <div key={label} className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">
                  {label}
                </span>
                <strong className="text-slate-800 mt-0.5 block">{val || '—'}</strong>
              </div>
            ))}
          </div>
        </section>
      </div>

      {selectedResult && (
        <ReportCardModal
          result={selectedResult}
          student={student}
          onClose={() => setSelectedResult(null)}
        />
      )}
    </div>
  );
};
