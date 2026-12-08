"use client";

import { useEffect, useMemo, useState } from "react";
import { Award, Printer, Loader2, Calendar } from "lucide-react";
import {
  ChildPortalData,
  ExamDoc,
  ExamResultDoc,
  fetchParentChildrenPortal,
  fetchStudentExamResults,
  fetchTeacherExams,
  UserRole,
} from "@/lib/firestore-service";
import { computeReportCardSummary } from "@/lib/exam-logic";

interface StudentResultsClientProps {
  tenantId: string;
  tenantName: string;
  uid: string;
  role: UserRole;
}

export default function StudentResultsClient({
  tenantId,
  tenantName,
  uid,
  role,
}: StudentResultsClientProps) {
  const [children, setChildren] = useState<ChildPortalData[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [examsByClass, setExamsByClass] = useState<Record<string, ExamDoc[]>>({});
  const [resultsByChild, setResultsByChild] = useState<
    Record<string, ExamResultDoc[]>
  >({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchParentChildrenPortal(tenantId, uid, role)
      .then(async (list) => {
        if (!active) return;
        setChildren(list);
        const classIds = Array.from(
          new Set(list.map((c) => c.profile.classId).filter(Boolean))
        );
        const [allExams, ...childResults] = await Promise.all([
          fetchTeacherExams(tenantId, classIds),
          ...list.map((c) => fetchStudentExamResults(tenantId, c.profile.id)),
        ]);
        if (!active) return;

        const exMap: Record<string, ExamDoc[]> = {};
        for (const ex of allExams) {
          exMap[ex.classId] = exMap[ex.classId] || [];
          exMap[ex.classId].push(ex);
        }
        setExamsByClass(exMap);

        const resMap: Record<string, ExamResultDoc[]> = {};
        list.forEach((c, idx) => {
          resMap[c.profile.id] = childResults[idx] || [];
        });
        setResultsByChild(resMap);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tenantId, uid, role]);

  const current = children[selectedIdx] || null;
  const classExams = current ? examsByClass[current.profile.classId] || [] : [];
  const publishedExamIds = useMemo(
    () =>
      new Set(
        classExams.filter((e) => e.status === "published").map((e) => e.id)
      ),
    [classExams]
  );

  const publishedResults = useMemo(() => {
    if (!current) return [];
    const all = resultsByChild[current.profile.id] || [];
    return all.filter((r) => publishedExamIds.has(r.examId));
  }, [current, resultsByChild, publishedExamIds]);

  const upcomingExams = useMemo(
    () => classExams.filter((e) => e.status === "scheduled"),
    [classExams]
  );

  const reportSummary = useMemo(
    () => computeReportCardSummary(publishedResults),
    [publishedResults]
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-7 w-7 animate-spin text-brand-primary" />
      </div>
    );
  }

  if (!current) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        No linked student profile found.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Award className="h-6 w-6 text-brand-primary" />
            Exams &amp; Report Card
          </h1>
          <p className="text-sm text-slate-600">
            View upcoming exam schedules and published report cards.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          disabled={publishedResults.length === 0}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <Printer className="h-4 w-4" />
          Print Report Card
        </button>
      </div>

      {children.length > 1 && (
        <div className="flex flex-wrap gap-2 print:hidden">
          {children.map((c, idx) => (
            <button
              key={c.profile.id}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                selectedIdx === idx
                  ? "bg-brand-primary text-white border-brand-primary"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {c.profile.name} ({c.classInfo?.name || "Class"})
            </button>
          ))}
        </div>
      )}

      {/* Printable Report Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5 print:border-0 print:shadow-none">
        <div className="border-b border-slate-200 pb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-primary">
              {tenantName} • Official Report Card
            </p>
            <h2 className="text-xl font-bold text-slate-900 mt-1">
              {current.profile.name}
            </h2>
            <p className="text-xs text-slate-600">
              Roll No: <span className="font-mono font-semibold">{current.profile.rollNumber}</span>{" "}
              • Class: <span className="font-semibold">{current.classInfo?.name || "Unassigned"}</span>
            </p>
          </div>

          {publishedResults.length > 0 && (
            <div className="text-right">
              <div className="text-xs text-slate-500">Overall Score</div>
              <div className="text-2xl font-extrabold text-emerald-800">
                {reportSummary.percentage}% ({reportSummary.overallGrade})
              </div>
              <div className="text-xs text-slate-500">
                {reportSummary.totalObtained} / {reportSummary.totalMax} marks
              </div>
            </div>
          )}
        </div>

        {publishedResults.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            No published exam results yet for {current.profile.name}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Exam &amp; Subject</th>
                  <th className="px-4 py-2.5">Marks</th>
                  <th className="px-4 py-2.5">Pass</th>
                  <th className="px-4 py-2.5">Grade</th>
                  <th className="px-4 py-2.5">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {publishedResults.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {r.examDate}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{r.subject}</div>
                      <div className="text-xs text-slate-500">{r.examTitle}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {r.isAbsent ? "Absent" : `${r.marksObtained} / ${r.maxMarks}`}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {r.passMarks}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          r.grade === "AB" || r.grade === "F"
                            ? "bg-red-100 text-red-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {r.grade}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {r.remarks || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>Powered by Madrasati</span>
          <img
            src="/brand/logo.png"
            alt="Madrasati"
            className="h-5 w-auto"
          />
        </div>
      </div>

      {/* Upcoming Exams */}
      {upcomingExams.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 print:hidden">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="h-4 w-4 text-brand-primary" />
            Upcoming Scheduled Exams
          </h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {upcomingExams.map((ex) => (
              <div
                key={ex.id}
                className="rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs"
              >
                <div className="font-bold text-slate-900">
                  {ex.title} — {ex.subject}
                </div>
                <div className="text-slate-600 mt-0.5">
                  Date: <span className="font-mono font-semibold">{ex.examDate}</span> • Max{" "}
                  {ex.maxMarks} marks
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
