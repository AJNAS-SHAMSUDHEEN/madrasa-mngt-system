"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Download,
  Printer,
  Loader2,
  AlertCircle,
} from "lucide-react";
import {
  AttendanceRecordDoc,
  ClassDoc,
  fetchAllTenantAttendance,
  fetchClasses,
  fetchStudents,
  StudentProfileDoc,
} from "@/lib/firestore-service";
import {
  buildClassAttendanceSummary,
  buildStudentAttendanceCsv,
  buildStudentAttendanceReport,
  computeAttendancePercentage,
  filterAttendanceByMonth,
} from "@/lib/attendance-report-logic";

interface AdminAttendanceReportClientProps {
  tenantId: string;
  tenantName: string;
}

export default function AdminAttendanceReportClient({
  tenantId,
  tenantName,
}: AdminAttendanceReportClientProps) {
  const [classes, setClasses] = useState<ClassDoc[]>([]);
  const [students, setStudents] = useState<StudentProfileDoc[]>([]);
  const [records, setRecords] = useState<AttendanceRecordDoc[]>([]);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [allMonths, setAllMonths] = useState(false);
  const [classFilter, setClassFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [clsList, stuList, attList] = await Promise.all([
        fetchClasses(tenantId),
        fetchStudents(tenantId),
        fetchAllTenantAttendance(tenantId),
      ]);
      setClasses(clsList);
      setStudents(stuList);
      setRecords(attList);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load attendance report."
      );
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const effectiveMonth = allMonths ? "" : month;

  const scopedRecords = useMemo(() => {
    const byMonth = filterAttendanceByMonth(records, effectiveMonth);
    return classFilter === "all"
      ? byMonth
      : byMonth.filter((r) => r.classId === classFilter);
  }, [records, effectiveMonth, classFilter]);

  const classRows = useMemo(
    () =>
      buildClassAttendanceSummary(classes, students, records, effectiveMonth),
    [classes, students, records, effectiveMonth]
  );

  const studentRows = useMemo(
    () =>
      buildStudentAttendanceReport(
        classes,
        students,
        records,
        effectiveMonth,
        classFilter
      ),
    [classes, students, records, effectiveMonth, classFilter]
  );

  const overallStats = useMemo(() => {
    const present = scopedRecords.filter((r) => r.status === "present").length;
    const late = scopedRecords.filter((r) => r.status === "late").length;
    const absent = scopedRecords.filter((r) => r.status === "absent").length;
    const excused = scopedRecords.filter((r) => r.status === "excused").length;
    const total = scopedRecords.length;
    return {
      total,
      present,
      late,
      absent,
      excused,
      rate: computeAttendancePercentage(present, late, total),
    };
  }, [scopedRecords]);

  function handleExportCsv() {
    const csv = buildStudentAttendanceCsv(studentRows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-report-${effectiveMonth || "all"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-7 w-7 animate-spin text-brand-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-brand-primary" />
            Attendance Reports
          </h1>
          <p className="text-sm text-slate-600">
            Class-wise monthly attendance percentages and student-wise breakdown.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={studentRows.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-primary-hover"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-end gap-4 print:hidden">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Month
          </label>
          <input
            type="month"
            disabled={allMonths}
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm text-slate-900 disabled:bg-slate-100 focus:border-brand-primary focus:outline-none"
          />
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 pb-2 cursor-pointer">
          <input
            type="checkbox"
            checked={allMonths}
            onChange={(e) => setAllMonths(e.target.checked)}
            className="rounded border-slate-300"
          />
          All Months
        </label>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Class Filter
          </label>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
          >
            <option value="all">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print:block border-b border-slate-200 pb-3">
        <h2 className="text-lg font-bold text-slate-900">
          {tenantName} — Attendance Report ({effectiveMonth || "All Months"})
        </h2>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
          <div className="text-xs font-semibold text-emerald-800">
            Attendance Rate
          </div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-900">
            {overallStats.rate}%
          </div>
          <div className="text-[11px] text-brand-primary mt-0.5">
            {overallStats.present + overallStats.late} / {overallStats.total} entries
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-600">Present + Late</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {overallStats.present}{" "}
            <span className="text-sm font-semibold text-amber-600">
              (+{overallStats.late} late)
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold text-red-600">Absent</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {overallStats.absent}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold text-sky-700">Excused</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {overallStats.excused}
          </div>
        </div>
      </div>

      {/* Class-wise Summary */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">
            Class-wise Summary ({effectiveMonth || "All Months"})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Class</th>
                <th className="px-5 py-3">Teacher</th>
                <th className="px-5 py-3">Students</th>
                <th className="px-5 py-3">Present</th>
                <th className="px-5 py-3">Late</th>
                <th className="px-5 py-3">Absent</th>
                <th className="px-5 py-3">Excused</th>
                <th className="px-5 py-3">Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {classRows.map((row) => (
                <tr key={row.classId} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-semibold text-slate-900">
                    {row.className}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-600">
                    {row.teacherName}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-700">
                    {row.studentCount}
                  </td>
                  <td className="px-5 py-3 text-xs font-semibold text-brand-primary">
                    {row.present}
                  </td>
                  <td className="px-5 py-3 text-xs font-semibold text-amber-600">
                    {row.late}
                  </td>
                  <td className="px-5 py-3 text-xs font-semibold text-red-600">
                    {row.absent}
                  </td>
                  <td className="px-5 py-3 text-xs font-semibold text-sky-700">
                    {row.excused}
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        row.totalMarked === 0
                          ? "bg-slate-100 text-slate-500"
                          : row.attendanceRate >= 75
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {row.totalMarked === 0 ? "—" : `${row.attendanceRate}%`}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Student-wise Breakdown */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">
            Student-wise Breakdown ({studentRows.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Roll</th>
                <th className="px-5 py-3">Student</th>
                <th className="px-5 py-3">Class</th>
                <th className="px-5 py-3">Present</th>
                <th className="px-5 py-3">Late</th>
                <th className="px-5 py-3">Absent</th>
                <th className="px-5 py-3">Excused</th>
                <th className="px-5 py-3">Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {studentRows.map((row) => (
                <tr key={row.studentId} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-mono text-xs text-slate-600">
                    {row.rollNumber}
                  </td>
                  <td className="px-5 py-3 font-semibold text-slate-900">
                    {row.studentName}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-600">
                    {row.className}
                  </td>
                  <td className="px-5 py-3 text-xs font-semibold text-brand-primary">
                    {row.present}
                  </td>
                  <td className="px-5 py-3 text-xs font-semibold text-amber-600">
                    {row.late}
                  </td>
                  <td className="px-5 py-3 text-xs font-semibold text-red-600">
                    {row.absent}
                  </td>
                  <td className="px-5 py-3 text-xs font-semibold text-sky-700">
                    {row.excused}
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        row.totalMarked === 0
                          ? "bg-slate-100 text-slate-500"
                          : row.attendanceRate >= 75
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {row.totalMarked === 0 ? "—" : `${row.attendanceRate}%`}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="hidden print:flex items-center justify-between border-t border-slate-200 pt-3 text-[11px] text-slate-500">
        <span>Powered by Madrasati</span>
        <img
          src="/brand/logo.png"
          alt="Madrasati"
          className="h-5 w-auto"
        />
      </div>
    </div>
  );
}
