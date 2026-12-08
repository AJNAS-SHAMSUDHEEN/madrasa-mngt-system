"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Award,
  Plus,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  ClassDoc,
  createExam,
  ExamDoc,
  fetchAllTenantExams,
  fetchClasses,
  fetchExamMarksRoster,
  fetchTeacherExams,
  saveExamMarksRoster,
  updateExamStatus,
  UserRole,
} from "@/lib/firestore-service";
import { computeExamGrade } from "@/lib/exam-logic";

interface MarksDraft {
  marksObtained: string;
  isAbsent: boolean;
  remarks: string;
}

interface RosterRow {
  studentId: string;
  rollNumber: string;
  name: string;
}

interface TeacherExamsClientProps {
  tenantId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
}

export default function TeacherExamsClient({
  tenantId,
  userId,
  userName,
  userRole,
}: TeacherExamsClientProps) {
  const isAdmin = userRole === "institution_admin";
  const [classes, setClasses] = useState<ClassDoc[]>([]);
  const [exams, setExams] = useState<ExamDoc[]>([]);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, MarksDraft>>({});
  const [loading, setLoading] = useState(true);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [creating, setCreating] = useState(false);
  const [savingMarks, setSavingMarks] = useState(false);

  const [title, setTitle] = useState("");
  const [classId, setClassId] = useState("");
  const [subject, setSubject] = useState("");
  const [examDate, setExamDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [maxMarks, setMaxMarks] = useState("100");
  const [passMarks, setPassMarks] = useState("35");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadExams = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const allClasses = await fetchClasses(tenantId);
      const visibleClasses = isAdmin
        ? allClasses
        : allClasses.filter((c) => c.teacherId === userId);
      setClasses(visibleClasses);
      if (visibleClasses.length > 0 && !classId) {
        setClassId(visibleClasses[0].id);
      }

      const list = isAdmin
        ? await fetchAllTenantExams(tenantId)
        : await fetchTeacherExams(
            tenantId,
            visibleClasses.map((c) => c.id)
          );
      setExams(list);
      if (list.length > 0 && !selectedExamId) {
        setSelectedExamId(list[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load exams.");
    } finally {
      setLoading(false);
    }
  }, [tenantId, userId, isAdmin, classId, selectedExamId]);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  const selectedExam = exams.find((e) => e.id === selectedExamId) || null;

  const loadRoster = useCallback(
    async (exam: ExamDoc) => {
      setLoadingRoster(true);
      setError("");
      try {
        const rows = await fetchExamMarksRoster(tenantId, exam);
        setRoster(
          rows.map((r) => ({
            studentId: r.studentId,
            rollNumber: r.rollNumber,
            name: r.name,
          }))
        );
        const nextDrafts: Record<string, MarksDraft> = {};
        for (const r of rows) {
          nextDrafts[r.studentId] = r.result
            ? {
                marksObtained: r.result.isAbsent
                  ? ""
                  : String(r.result.marksObtained),
                isAbsent: r.result.isAbsent,
                remarks: r.result.remarks,
              }
            : {
                marksObtained: "",
                isAbsent: false,
                remarks: "",
              };
        }
        setDrafts(nextDrafts);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load students.");
      } finally {
        setLoadingRoster(false);
      }
    },
    [tenantId]
  );

  useEffect(() => {
    if (selectedExam) {
      loadRoster(selectedExam);
    }
  }, [selectedExam, loadRoster]);

  async function handleCreateExam(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");
    const cls = classes.find((c) => c.id === classId);
    if (!cls) {
      setError("Please select a class.");
      return;
    }
    if (!title.trim() || !subject.trim()) {
      setError("Exam title and subject are required.");
      return;
    }
    setCreating(true);
    try {
      const created = await createExam({
        tenantId,
        title,
        classId: cls.id,
        className: cls.name,
        examDate,
        subject,
        maxMarks: Number(maxMarks) || 100,
        passMarks: Number(passMarks) || 0,
        createdBy: userId,
        createdByName: userName,
      });
      setTitle("");
      setSubject("");
      setSelectedExamId(created.id);
      setMessage(`Scheduled "${created.title} — ${created.subject}".`);
      await loadExams();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create exam.");
    } finally {
      setCreating(false);
    }
  }

  async function handleSaveMarks() {
    if (!selectedExam) return;
    setMessage("");
    setError("");
    const entries = roster
      .map((s) => {
        const d = drafts[s.studentId];
        if (!d) return null;
        if (!d.isAbsent && d.marksObtained.trim() === "") return null;
        return {
          studentId: s.studentId,
          studentName: s.name,
          rollNumber: s.rollNumber,
          marksObtained: d.isAbsent ? 0 : Number(d.marksObtained) || 0,
          isAbsent: d.isAbsent,
          remarks: d.remarks,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (entries.length === 0) {
      setError("Enter marks or mark absent for at least one student.");
      return;
    }

    setSavingMarks(true);
    try {
      const count = await saveExamMarksRoster({
        tenantId,
        exam: selectedExam,
        markedBy: userId,
        markedByName: userName,
        entries,
      });
      setMessage(`Saved marks for ${count} student(s).`);
      await loadRoster(selectedExam);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save marks.");
    } finally {
      setSavingMarks(false);
    }
  }

  async function handleTogglePublish(exam: ExamDoc) {
    setError("");
    setMessage("");
    try {
      const next = exam.status === "published" ? "scheduled" : "published";
      await updateExamStatus(exam.id, next);
      setMessage(
        next === "published"
          ? `Published results for "${exam.title} — ${exam.subject}". Parents can now view report cards.`
          : `Unpublished results for "${exam.title} — ${exam.subject}".`
      );
      await loadExams();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update exam status.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Award className="h-6 w-6 text-brand-primary" />
          Exams &amp; Marks Entry
        </h1>
        <p className="text-sm text-slate-600">
          Schedule exams, enter student marks, and publish report cards to parents.
        </p>
      </div>

      {/* Create Exam */}
      <form
        onSubmit={handleCreateExam}
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-sm"
      >
        <h2 className="text-base font-bold text-slate-900">Schedule New Exam</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Exam Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Half-Yearly Exam 2026"
              maxLength={120}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Class / Batch
            </label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Fiqh & Aqeedah"
              maxLength={120}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Exam Date
            </label>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Max Marks
            </label>
            <input
              type="number"
              min="1"
              max="1000"
              value={maxMarks}
              onChange={(e) => setMaxMarks(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Pass Marks
            </label>
            <input
              type="number"
              min="0"
              max="1000"
              value={passMarks}
              onChange={(e) => setPassMarks(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={creating || classes.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-50"
          >
            {creating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Add Exam
          </button>
        </div>
      </form>

      {message && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Exam Selector & Marks Roster */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-12">
          <Loader2 className="h-6 w-6 animate-spin text-brand-primary" />
        </div>
      ) : exams.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No exams scheduled yet. Create one above to enter marks.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex-1">
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1">
                Select Exam for Marks Entry
              </label>
              <select
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.examDate} • {ex.title} — {ex.subject} ({ex.className}) [
                    {ex.status === "published" ? "Published" : "Draft"}]
                  </option>
                ))}
              </select>
            </div>

            {selectedExam && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleTogglePublish(selectedExam)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold ${
                    selectedExam.status === "published"
                      ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                      : "border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100"
                  }`}
                >
                  {selectedExam.status === "published" ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" /> Unpublish
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" /> Publish to Parents
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleSaveMarks}
                  disabled={savingMarks || loadingRoster || roster.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-xs font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-50"
                >
                  {savingMarks ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save Marks
                </button>
              </div>
            )}
          </div>

          {selectedExam && (
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
              <div className="border-b border-slate-200 px-5 py-3 bg-slate-50 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong className="text-slate-900">{selectedExam.title}</strong>{" "}
                  • {selectedExam.subject} ({selectedExam.className})
                </span>
                <span>
                  Max: <strong>{selectedExam.maxMarks}</strong> • Pass:{" "}
                  <strong>{selectedExam.passMarks}</strong>
                </span>
              </div>

              {loadingRoster ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-brand-primary" />
                </div>
              ) : roster.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No active students in this class.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {roster.map((stu) => {
                    const d = drafts[stu.studentId] || {
                      marksObtained: "",
                      isAbsent: false,
                      remarks: "",
                    };
                    const numeric = Number(d.marksObtained) || 0;
                    const grade =
                      d.isAbsent || d.marksObtained !== ""
                        ? computeExamGrade(
                            numeric,
                            selectedExam.maxMarks,
                            selectedExam.passMarks,
                            d.isAbsent
                          )
                        : "—";

                    return (
                      <div
                        key={stu.studentId}
                        className="p-4 flex flex-col lg:flex-row lg:items-center gap-3"
                      >
                        <div className="flex items-center gap-2.5 lg:w-56 shrink-0">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700">
                            {stu.rollNumber}
                          </span>
                          <span className="text-sm font-semibold text-slate-900">
                            {stu.name}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 flex-1">
                          <input
                            type="number"
                            min="0"
                            max={selectedExam.maxMarks}
                            step="0.5"
                            disabled={d.isAbsent}
                            value={d.isAbsent ? "" : d.marksObtained}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [stu.studentId]: {
                                  ...d,
                                  marksObtained: e.target.value,
                                },
                              }))
                            }
                            placeholder={`0 - ${selectedExam.maxMarks}`}
                            className="w-28 rounded-xl border border-slate-300 px-3 py-1.5 text-sm text-slate-900 disabled:bg-slate-100 focus:border-brand-primary focus:outline-none"
                          />

                          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={d.isAbsent}
                              onChange={(e) =>
                                setDrafts((prev) => ({
                                  ...prev,
                                  [stu.studentId]: {
                                    ...d,
                                    isAbsent: e.target.checked,
                                  },
                                }))
                              }
                              className="rounded border-slate-300"
                            />
                            Absent
                          </label>

                          <span
                            className={`inline-flex h-7 min-w-10 items-center justify-center rounded-lg px-2 text-xs font-bold ${
                              grade === "AB" || grade === "F"
                                ? "bg-red-100 text-red-800"
                                : grade === "—"
                                ? "bg-slate-100 text-slate-500"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {grade}
                          </span>

                          <input
                            type="text"
                            value={d.remarks}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [stu.studentId]: { ...d, remarks: e.target.value },
                              }))
                            }
                            placeholder="Remarks..."
                            maxLength={500}
                            className="flex-1 min-w-40 rounded-xl border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
