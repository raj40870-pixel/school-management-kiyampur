import React from 'react';
import { Award, Printer, X } from 'lucide-react';
import { CLASS_LABELS, SCHOOL_INFO } from '../data/schoolDefaults';
import { ExamResult, StudentRecord } from '../types/school';

interface ReportCardModalProps {
  result: ExamResult;
  student?: StudentRecord | null;
  onClose: () => void;
}

export const ReportCardModal: React.FC<ReportCardModalProps> = ({
  result,
  student,
  onClose,
}) => {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-start justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-3xl w-full my-6 shadow-2xl border border-slate-200 overflow-hidden print-only-sheet">
        {/* Modal Toolbar (Hidden on Print) */}
        <div className="no-print flex items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-200">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F4C81]">
            <Award className="w-4 h-4" />
            <span>Official Statement of Marks / Report Card</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 bg-[#0F4C81] hover:bg-[#0A3357] text-white text-xs font-bold px-3.5 py-2 rounded-xl transition shadow-xs"
            >
              <Printer className="w-4 h-4" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-200 transition"
              aria-label="Close report card"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Marksheet Body */}
        <div className="p-6 sm:p-10 space-y-6 text-slate-900">
          {/* Header */}
          <div className="border-b-2 border-[#0F4C81] pb-5 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            <img
              src={SCHOOL_INFO.logoUrl}
              alt="GSSSS Kiyampur Crest"
              className="w-20 h-20 rounded-full object-cover border-2 border-[#0F4C81] shrink-0"
            />
            <div className="flex-1">
              <p className="text-[11px] font-bold uppercase tracking-widest text-amber-700">
                Department of School Education, Government of Punjab
              </p>
              <h2 className="text-xl sm:text-2xl font-black text-[#0F4C81] mt-0.5">
                {SCHOOL_INFO.name}
              </h2>
              <p className="text-xs font-semibold text-slate-600 mt-0.5">
                UDISE Code: {SCHOOL_INFO.udiseCode} • Block: {SCHOOL_INFO.block} • District: {SCHOOL_INFO.district} ({SCHOOL_INFO.state}) - {SCHOOL_INFO.pinCode}
              </p>
              <div className="mt-2 inline-flex items-center gap-2 bg-blue-50 border border-blue-200 text-[#0F4C81] text-xs font-bold px-3 py-1 rounded-lg">
                <span>{result.examLabel}</span>
                <span>•</span>
                <span>Session {result.session}</span>
              </div>
            </div>
          </div>

          {/* Student Details Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 block">
                Student Name
              </span>
              <strong className="text-sm text-slate-900">{result.studentName}</strong>
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 block">
                Student ID / Reg. No
              </span>
              <strong className="font-mono text-sm text-[#0F4C81]">{result.studentId}</strong>
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 block">
                Class & Section
              </span>
              <strong>
                {CLASS_LABELS[result.className] || result.className} ({result.section || 'A'})
              </strong>
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 block">
                Father's Name
              </span>
              <strong>{result.fatherName || student?.fatherName || '—'}</strong>
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 block">
                Mother's Name
              </span>
              <strong>{student?.motherName || '—'}</strong>
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 block">
                Date of Birth
              </span>
              <strong>{student?.dob || '—'}</strong>
            </div>
          </div>

          {/* Marks Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-300">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-[#0F4C81] text-white">
                  <th className="py-3 px-4 font-bold">S.No</th>
                  <th className="py-3 px-4 font-bold">Subject</th>
                  <th className="py-3 px-4 font-bold text-right">Max Marks</th>
                  <th className="py-3 px-4 font-bold text-right">Marks Obtained</th>
                  <th className="py-3 px-4 font-bold text-center">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {result.subjects.map((sub, idx) => (
                  <tr key={sub.name} className="even:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono text-slate-500">{idx + 1}</td>
                    <td className="py-2.5 px-4 font-bold text-slate-800">{sub.name}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{sub.max}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900">
                      {sub.obtained}
                    </td>
                    <td className="py-2.5 px-4 text-center font-bold text-[#0F4C81]">
                      {sub.grade || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-blue-50/80 border-t-2 border-[#0F4C81] font-extrabold text-slate-900">
                  <td className="py-3 px-4" colSpan={2}>
                    GRAND TOTAL
                  </td>
                  <td className="py-3 px-4 text-right font-mono">{result.totalMax}</td>
                  <td className="py-3 px-4 text-right font-mono text-[#0F4C81]">
                    {result.totalObtained}
                  </td>
                  <td className="py-3 px-4 text-center">{result.grade}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="text-[10px] text-slate-500 uppercase font-bold block">
                Percentage
              </span>
              <span className="text-lg font-black text-[#0F4C81]">{result.percentage}%</span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="text-[10px] text-slate-500 uppercase font-bold block">
                Overall Grade
              </span>
              <span className="text-lg font-black text-slate-900">{result.grade}</span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="text-[10px] text-slate-500 uppercase font-bold block">
                Attendance
              </span>
              <span className="text-lg font-black text-slate-900">
                {result.attendancePct > 0 ? `${result.attendancePct}%` : '—'}
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="text-[10px] text-slate-500 uppercase font-bold block">
                Final Result
              </span>
              <span
                className={`text-lg font-black ${
                  result.resultStatus === 'Pass'
                    ? 'text-emerald-700'
                    : result.resultStatus === 'Compartment'
                      ? 'text-amber-700'
                      : 'text-red-700'
                }`}
              >
                {result.resultStatus.toUpperCase()}
              </span>
            </div>
          </div>

          {result.remarks && (
            <div className="rounded-xl border border-slate-200 bg-amber-50/60 px-4 py-3 text-xs text-slate-700">
              <strong className="text-slate-900">Teacher / Principal Remarks:</strong>{' '}
              {result.remarks}
            </div>
          )}

          {/* Signatures */}
          <div className="pt-8 grid grid-cols-3 gap-6 text-center text-xs text-slate-600">
            <div className="border-t border-slate-300 pt-2">
              <p className="font-bold text-slate-800">Class Teacher</p>
              <p className="text-[11px] text-slate-400">Updated by: {result.updatedByName}</p>
            </div>
            <div className="border-t border-slate-300 pt-2">
              <p className="font-bold text-slate-800">Exam In-charge</p>
              <p className="text-[11px] text-slate-400">GSSSS Kiyampur</p>
            </div>
            <div className="border-t border-slate-300 pt-2">
              <p className="font-bold text-slate-800">Principal / Head of School</p>
              <p className="text-[11px] text-slate-400">UDISE: {SCHOOL_INFO.udiseCode}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
