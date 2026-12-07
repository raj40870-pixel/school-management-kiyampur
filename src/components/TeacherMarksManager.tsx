import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Plus,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import {
  calculateResultSummary,
  CLASS_LABELS,
  CLASS_OPTIONS,
  DEFAULT_SUBJECTS_BY_CLASS,
  EXAM_TERMS,
  SCHOOL_INFO,
} from '../data/schoolDefaults';
import {
  fetchExamResultsByClass,
  saveStudentExamResult,
} from '../services/schoolService';
import { ExamResult, StudentRecord, SubjectMark, UserAccount } from '../types/school';
import { ReportCardModal } from './ReportCardModal';

interface TeacherMarksManagerProps {
  students: StudentRecord[];
  currentUser: UserAccount;
  allowedClasses?: string[];
}

interface DraftRow {
  scores: Record<string, number>;
  attendancePct: number;
  remarks: string;
  isPublished: boolean;
}

export const TeacherMarksManager: React.FC<TeacherMarksManagerProps> = ({
  students,
  currentUser,
  allowedClasses,
}) => {
  const selectableClasses = useMemo(
    () =>
      allowedClasses && allowedClasses.length > 0
        ? CLASS_OPTIONS.filter((c) => allowedClasses.includes(c))
        : [...CLASS_OPTIONS],
    [allowedClasses]
  );

  const [selectedClass, setSelectedClass] = useState<string>(
    () => selectableClasses[0] || '10th'
  );
  const [selectedExamId, setSelectedExamId] = useState<string>(EXAM_TERMS[2].examId);
  const [searchQuery, setSearchQuery] = useState('');
  const [subjects, setSubjects] = useState<{ name: string; max: number }[]>(
    () => DEFAULT_SUBJECTS_BY_CLASS[selectableClasses[0] || '10th'] || DEFAULT_SUBJECTS_BY_CLASS['10th']
  );
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectMax, setNewSubjectMax] = useState(100);
  const [existingResults, setExistingResults] = useState<Record<string, ExamResult>>({});
  const [drafts, setDrafts] = useState<Record<string, DraftRow>>({});
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [previewData, setPreviewData] = useState<{
    result: ExamResult;
    student: StudentRecord;
  } | null>(null);

  const selectedExam = useMemo(
    () => EXAM_TERMS.find((e) => e.examId === selectedExamId) || EXAM_TERMS[2],
    [selectedExamId]
  );

  useEffect(() => {
    if (selectableClasses.length > 0 && !selectableClasses.includes(selectedClass as (typeof CLASS_OPTIONS)[number])) {
      setSelectedClass(selectableClasses[0]);
    }
  }, [selectableClasses, selectedClass]);

  // Reset subject template when class changes
  useEffect(() => {
    setSubjects(
      DEFAULT_SUBJECTS_BY_CLASS[selectedClass] || DEFAULT_SUBJECTS_BY_CLASS['10th']
    );
  }, [selectedClass]);

  const classStudents = useMemo(() => {
    const filtered = students.filter((s) => s.className === selectedClass);
    if (!searchQuery.trim()) return filtered;
    const q = searchQuery.toLowerCase().trim();
    return filtered.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.studentId.toLowerCase().includes(q) ||
        s.fatherName.toLowerCase().includes(q)
    );
  }, [students, selectedClass, searchQuery]);

  // Load existing results for class + exam
  useEffect(() => {
    let active = true;
    const loadResults = async () => {
      setLoading(true);
      setErrorMessage('');
      setStatusMessage('');
      try {
        const list = await fetchExamResultsByClass(selectedClass, selectedExamId);
        if (!active) return;
        const resultMap: Record<string, ExamResult> = {};
        const nextDrafts: Record<string, DraftRow> = {};

        // If saved results already have custom subject names, adopt the first result's subject columns
        if (list.length > 0 && list[0].subjects?.length) {
          setSubjects(list[0].subjects.map((sub) => ({ name: sub.name, max: sub.max })));
        }

        list.forEach((res) => {
          resultMap[res.studentId] = res;
          const scoreMap: Record<string, number> = {};
          res.subjects.forEach((sub) => {
            scoreMap[sub.name] = sub.obtained;
          });
          nextDrafts[res.studentId] = {
            scores: scoreMap,
            attendancePct: res.attendancePct || 0,
            remarks: res.remarks || '',
            isPublished: res.isPublished,
          };
        });
        setExistingResults(resultMap);
        setDrafts(nextDrafts);
      } catch (err) {
        if (active) {
          setErrorMessage(err instanceof Error ? err.message : 'Could not load marks.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadResults();
    return () => {
      active = false;
    };
  }, [selectedClass, selectedExamId]);

  const getDraft = (studentId: string): DraftRow => {
    return (
      drafts[studentId] || {
        scores: {},
        attendancePct: 0,
        remarks: '',
        isPublished: true,
      }
    );
  };

  const updateScore = (studentId: string, subjectName: string, rawValue: string, max: number) => {
    const num = Math.max(0, Math.min(max, Number(rawValue) || 0));
    setDrafts((prev) => {
      const current = prev[studentId] || {
        scores: {},
        attendancePct: 0,
        remarks: '',
        isPublished: true,
      };
      return {
        ...prev,
        [studentId]: {
          ...current,
          scores: {
            ...current.scores,
            [subjectName]: num,
          },
        },
      };
    });
  };

  const updateRowMeta = (
    studentId: string,
    patch: Partial<Pick<DraftRow, 'attendancePct' | 'remarks' | 'isPublished'>>
  ) => {
    setDrafts((prev) => {
      const current = prev[studentId] || {
        scores: {},
        attendancePct: 0,
        remarks: '',
        isPublished: true,
      };
      return {
        ...prev,
        [studentId]: { ...current, ...patch },
      };
    });
  };

  const buildSubjectMarksForStudent = (studentId: string): SubjectMark[] => {
    const draft = getDraft(studentId);
    return subjects.map((sub) => ({
      name: sub.name,
      obtained: draft.scores[sub.name] ?? 0,
      max: sub.max,
    }));
  };

  const handleSaveSingle = async (student: StudentRecord) => {
    setSavingId(student.studentId);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const draft = getDraft(student.studentId);
      const saved = await saveStudentExamResult(
        {
          student,
          examId: selectedExam.examId,
          examLabel: selectedExam.examLabel,
          session: SCHOOL_INFO.session,
          subjects: buildSubjectMarksForStudent(student.studentId),
          attendancePct: draft.attendancePct,
          remarks: draft.remarks,
          isPublished: draft.isPublished,
        },
        currentUser
      );
      setExistingResults((prev) => ({ ...prev, [student.studentId]: saved }));
      setStatusMessage(`Marks saved for ${student.name} (${saved.percentage}% - ${saved.resultStatus}).`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save marks.');
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveClassMarks = async () => {
    if (classStudents.length === 0) return;
    setSavingAll(true);
    setErrorMessage('');
    setStatusMessage('');
    let count = 0;
    try {
      // Only save rows that have been edited or already exist
      const targets = classStudents.filter((s) => drafts[s.studentId]);
      if (targets.length === 0) {
        setErrorMessage('Enter marks for at least one student before saving.');
        setSavingAll(false);
        return;
      }
      for (const stu of targets) {
        const draft = getDraft(stu.studentId);
        const saved = await saveStudentExamResult(
          {
            student: stu,
            examId: selectedExam.examId,
            examLabel: selectedExam.examLabel,
            session: SCHOOL_INFO.session,
            subjects: buildSubjectMarksForStudent(stu.studentId),
            attendancePct: draft.attendancePct,
            remarks: draft.remarks,
            isPublished: draft.isPublished,
          },
          currentUser
        );
        setExistingResults((prev) => ({ ...prev, [stu.studentId]: saved }));
        count += 1;
      }
      setStatusMessage(`Saved & synced ${count} student marksheets for ${CLASS_LABELS[selectedClass]} (${selectedExam.shortLabel}).`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed during batch marks save.');
    } finally {
      setSavingAll(false);
    }
  };

  const handleAddSubject = () => {
    const clean = newSubjectName.trim().slice(0, 80);
    if (!clean || subjects.length >= 12) return;
    if (subjects.some((s) => s.name.toLowerCase() === clean.toLowerCase())) return;
    setSubjects((prev) => [...prev, { name: clean, max: Math.max(10, Math.min(500, newSubjectMax || 100)) }]);
    setNewSubjectName('');
  };

  const handleRemoveSubject = (name: string) => {
    if (subjects.length <= 1) return;
    setSubjects((prev) => prev.filter((s) => s.name !== name));
  };

  const handleExportCsv = () => {
    const headers = [
      'Student ID',
      'Student Name',
      'Father Name',
      'Class',
      ...subjects.map((s) => `${s.name} (/${s.max})`),
      'Total Obtained',
      'Total Max',
      'Percentage',
      'Grade',
      'Result',
    ];
    const rows = classStudents.map((stu) => {
      const summary = calculateResultSummary(buildSubjectMarksForStudent(stu.studentId));
      return [
        stu.studentId,
        `"${stu.name.replace(/"/g, '""')}"`,
        `"${stu.fatherName.replace(/"/g, '""')}"`,
        stu.className,
        ...summary.subjects.map((sub) => sub.obtained),
        summary.totalObtained,
        summary.totalMax,
        summary.percentage,
        summary.grade,
        summary.resultStatus,
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `GSSSS_Kiyampur_${selectedClass}_${selectedExam.shortLabel}_Marks.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Controls Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-extrabold text-[#0F4C81] flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5" />
              <span>Marks Upload & Marksheet Entry</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Enter Term-1, Pre-Board, or Annual Exam marks. Published marks appear immediately on Student Portals.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={classStudents.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={handleSaveClassMarks}
              disabled={savingAll || classStudents.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-bold shadow-xs disabled:opacity-50 transition"
            >
              <Save className="w-4 h-4" />
              {savingAll ? 'Saving Marks...' : 'Save Edited Class Marks'}
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
              Class
            </label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
            >
              {selectableClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {CLASS_LABELS[cls]} ({students.filter((s) => s.className === cls).length} students)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
              Examination Term
            </label>
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
            >
              {EXAM_TERMS.map((term) => (
                <option key={term.examId} value={term.examId}>
                  {term.examLabel}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
              Filter Student
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Name or Student ID..."
                className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
              />
            </div>
          </div>
        </div>

        {/* Subject Configuration Bar */}
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase">
              Active Subjects ({subjects.length}/12)
            </span>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                placeholder="Add subject (e.g. Horticulture)"
                className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
              />
              <input
                type="number"
                min={10}
                max={500}
                value={newSubjectMax}
                onChange={(e) => setNewSubjectMax(Number(e.target.value))}
                className="w-16 bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 text-xs font-mono"
                title="Max marks"
              />
              <button
                type="button"
                onClick={handleAddSubject}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0F4C81] text-white px-2.5 py-1 text-xs font-bold hover:bg-[#0A3357]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {subjects.map((sub) => (
              <span
                key={sub.name}
                className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-200 text-[#0F4C81] px-2.5 py-1 rounded-lg text-[11px] font-bold"
              >
                <span>
                  {sub.name} ({sub.max})
                </span>
                {subjects.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveSubject(sub.name)}
                    className="text-blue-400 hover:text-red-600"
                    title={`Remove ${sub.name}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">
          {errorMessage}
        </div>
      )}

      {/* Marks Spreadsheet Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-600 uppercase text-[10px] font-extrabold border-b border-slate-200">
                <th className="py-3 px-3 sticky left-0 bg-slate-100 z-10 min-w-[180px]">
                  Student
                </th>
                {subjects.map((sub) => (
                  <th key={sub.name} className="py-3 px-2 text-center min-w-[92px]">
                    <div>{sub.name}</div>
                    <div className="text-[9px] text-slate-400 font-mono">Max {sub.max}</div>
                  </th>
                ))}
                <th className="py-3 px-2 text-center min-w-[76px]">Att. %</th>
                <th className="py-3 px-2 text-center min-w-[95px]">Summary</th>
                <th className="py-3 px-2 text-center min-w-[85px]">Publish</th>
                <th className="py-3 px-3 text-right min-w-[130px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={subjects.length + 5} className="py-10 text-center text-slate-400">
                    Loading marksheet records from Firebase...
                  </td>
                </tr>
              ) : classStudents.length === 0 ? (
                <tr>
                  <td colSpan={subjects.length + 5} className="py-10 text-center text-slate-400">
                    No students found in {CLASS_LABELS[selectedClass]}. Import or add students in Principal Dashboard first.
                  </td>
                </tr>
              ) : (
                classStudents.map((stu) => {
                  const draft = getDraft(stu.studentId);
                  const saved = existingResults[stu.studentId];
                  const subMarks = buildSubjectMarksForStudent(stu.studentId);
                  const summary = calculateResultSummary(subMarks);
                  const hasSaved = Boolean(saved);

                  return (
                    <tr key={stu.studentId} className="hover:bg-blue-50/30 transition">
                      <td className="py-2.5 px-3 sticky left-0 bg-white border-r border-slate-100">
                        <div className="font-bold text-slate-900">{stu.name}</div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          ID: {stu.studentId} {stu.section ? `• ${stu.section}` : ''}
                        </div>
                      </td>

                      {subjects.map((sub) => (
                        <td key={sub.name} className="py-2 px-1.5 text-center">
                          <input
                            type="number"
                            min={0}
                            max={sub.max}
                            value={draft.scores[sub.name] ?? ''}
                            placeholder="0"
                            onChange={(e) =>
                              updateScore(stu.studentId, sub.name, e.target.value, sub.max)
                            }
                            className="w-16 text-center font-mono font-bold bg-slate-50 border border-slate-300 rounded-lg py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                          />
                        </td>
                      ))}

                      <td className="py-2 px-1.5 text-center">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={draft.attendancePct || ''}
                          placeholder="%"
                          onChange={(e) =>
                            updateRowMeta(stu.studentId, {
                              attendancePct: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                            })
                          }
                          className="w-14 text-center font-mono bg-slate-50 border border-slate-300 rounded-lg py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#0F4C81]"
                        />
                      </td>

                      <td className="py-2 px-2 text-center">
                        <div className="font-mono font-bold text-[#0F4C81]">
                          {summary.totalObtained}/{summary.totalMax}
                        </div>
                        <div className="text-[10px] font-bold">
                          <span>{summary.percentage}%</span>{' '}
                          <span
                            className={
                              summary.resultStatus === 'Pass'
                                ? 'text-emerald-600'
                                : summary.resultStatus === 'Compartment'
                                  ? 'text-amber-600'
                                  : 'text-red-600'
                            }
                          >
                            ({summary.resultStatus})
                          </span>
                        </div>
                      </td>

                      <td className="py-2 px-2 text-center">
                        <label className="inline-flex items-center gap-1 cursor-pointer text-[11px] font-semibold">
                          <input
                            type="checkbox"
                            checked={draft.isPublished}
                            onChange={(e) =>
                              updateRowMeta(stu.studentId, { isPublished: e.target.checked })
                            }
                            className="rounded border-slate-300 text-[#0F4C81]"
                          />
                          <span>{draft.isPublished ? 'Live' : 'Draft'}</span>
                        </label>
                      </td>

                      <td className="py-2 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSaveSingle(stu)}
                            disabled={savingId === stu.studentId}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-white transition ${
                              hasSaved
                                ? 'bg-[#0F4C81] hover:bg-[#0A3357]'
                                : 'bg-emerald-600 hover:bg-emerald-700'
                            }`}
                          >
                            {savingId === stu.studentId ? '...' : hasSaved ? 'Update' : 'Save'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const currentResult: ExamResult = saved || {
                                resultId: `${stu.studentId}_${selectedExam.examId}`,
                                studentId: stu.studentId,
                                studentName: stu.name,
                                fatherName: stu.fatherName,
                                className: stu.className,
                                section: stu.section || 'A',
                                examId: selectedExam.examId,
                                examLabel: selectedExam.examLabel,
                                session: SCHOOL_INFO.session,
                                subjects: summary.subjects,
                                totalObtained: summary.totalObtained,
                                totalMax: summary.totalMax,
                                percentage: summary.percentage,
                                grade: summary.grade,
                                resultStatus: summary.resultStatus,
                                attendancePct: draft.attendancePct,
                                remarks: draft.remarks,
                                isPublished: draft.isPublished,
                                updatedByUid: currentUser.uid,
                                updatedByName: currentUser.displayName,
                              };
                              setPreviewData({ result: currentResult, student: stu });
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                            title="Preview Official Report Card"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between text-[11px] text-slate-500">
          <span>
            Showing {classStudents.length} students in {CLASS_LABELS[selectedClass]}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-[#0F4C81]">
            <Award className="w-3.5 h-3.5" />
            Live saved marksheets: {Object.keys(existingResults).length}
          </span>
        </div>
      </div>

      {previewData && (
        <ReportCardModal
          result={previewData.result}
          student={previewData.student}
          onClose={() => setPreviewData(null)}
        />
      )}
    </div>
  );
};
