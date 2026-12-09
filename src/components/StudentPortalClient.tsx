"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  XCircle,
  FileCheck2,
  BookOpen,
  User,
  Phone,
  MapPin,
  Loader2,
  Users,
  Wallet,
  ArrowRight,
  AlertTriangle,
  Megaphone,
  HeartHandshake,
  Bell,
  Search,
  CalendarCheck,
  Award,
  Clock as ClockIcon,
  ShieldCheck,
} from "lucide-react";
import {
  AnnouncementDoc,
  ChildPortalData,
  fetchParentAnnouncements,
  fetchParentChildrenPortal,
  UserRole,
} from "@/lib/firestore-service";
import { FeeRecordDoc, fetchMyStudentFees } from "@/lib/fee-service";
import { computeFamilySummary } from "@/lib/parent-summary";

interface StudentPortalClientProps {
  tenantId: string;
  uid: string;
  role: UserRole;
  userName: string;
}

export default function StudentPortalClient({
  tenantId,
  uid,
  role,
  userName,
}: StudentPortalClientProps) {
  const [children, setChildren] = useState<ChildPortalData[]>([]);
  const [feesByChild, setFeesByChild] = useState<Record<string, FeeRecordDoc[]>>({});
  const [announcements, setAnnouncements] = useState<AnnouncementDoc[]>([]);
  const [selectedView, setSelectedView] = useState<"all" | number>(0);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const list = await fetchParentChildrenPortal(tenantId, uid, role);
        setChildren(list);
        if (list.length > 1) {
          setSelectedView("all");
        } else {
          setSelectedView(0);
        }

        const feeMap: Record<string, FeeRecordDoc[]> = {};
        await Promise.all(
          list.map(async (child) => {
            try {
              const res = await fetchMyStudentFees(tenantId, child.profile.id);
              feeMap[child.profile.id] = res.records;
            } catch {
              feeMap[child.profile.id] = [];
            }
          })
        );
        setFeesByChild(feeMap);

        try {
          const classIds = Array.from(
            new Set(list.map((c) => c.profile.classId).filter(Boolean))
          );
          const notices = await fetchParentAnnouncements(tenantId, classIds);
          setAnnouncements(notices);
        } catch {
          setAnnouncements([]);
        }
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [tenantId, uid, role]);

  const familySummary = useMemo(() => {
    return computeFamilySummary(
      children.map((c) => ({
        studentId: c.profile.id,
        studentName: c.profile.name,
        rollNumber: c.profile.rollNumber,
        className: c.classInfo?.name || "Unassigned",
        attendanceRate: c.summary.attendanceRate,
        presentDays: c.summary.present + c.summary.late,
        totalDays: c.summary.total,
        feeRecords: feesByChild[c.profile.id] || [],
      }))
    );
  }, [children, feesByChild]);

  if (loading) {
    return (
      <div className="p-12 text-center text-sm text-slate-600 flex flex-col items-center justify-center gap-3">
        <img src="/brand/mark.svg" alt="Madrasati" className="h-10 w-auto animate-pulse" />
        <div className="flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-brand-primary" />
          <span>Loading records...</span>
        </div>
      </div>
    );
  }

  if (children.length === 0) {
    return (
      <div className="liquid-glass rounded-3xl p-8 text-center space-y-3">
        <img src="/brand/mark.svg" alt="Madrasati" className="mx-auto h-10 w-auto opacity-80" />
        <p className="text-sm text-slate-600">
          No linked student profiles found. Please contact your Madrasa teacher or administrator.
        </p>
      </div>
    );
  }

  const isAllView = children.length > 1 && selectedView === "all";
  const current =
    typeof selectedView === "number"
      ? children[selectedView] || children[0]
      : children[0];

  const filteredRecords =
    statusFilter === "all"
      ? current.records
      : current.records.filter((r) => r.status === statusFilter);

  const quickTiles = [
    {
      label: "Attendance",
      href: "#attendance-section",
      icon: CheckCircle2,
      color: "bg-emerald-50 text-emerald-700",
      onClick: () => {
        if (isAllView) setSelectedView(0);
      },
    },
    {
      label: "Hifz / Tilawah",
      href: "#hifz-section",
      icon: BookOpen,
      color: "bg-brand-primary-soft text-brand-primary",
      onClick: () => {
        if (isAllView) setSelectedView(0);
      },
    },
    {
      label: "Prayer & Dua",
      href: "#tarbiyah-section",
      icon: HeartHandshake,
      color: "bg-rose-50 text-rose-700",
      onClick: () => {
        if (isAllView) setSelectedView(0);
      },
    },
    {
      label: "Time Table",
      href: "/dashboard/student/timetable",
      icon: ClockIcon,
      color: "bg-sky-50 text-sky-700",
    },
    {
      label: "Apply Leave",
      href: "/dashboard/student/leave",
      icon: CalendarCheck,
      color: "bg-amber-50 text-amber-700",
    },
    {
      label: "Results",
      href: "/dashboard/student/results",
      icon: Award,
      color: "bg-indigo-50 text-indigo-700",
    },
    {
      label: "Fees",
      href: "/dashboard/student/fees",
      icon: Wallet,
      color: "bg-brand-accent-soft text-amber-900",
    },
    {
      label: "Messages",
      href: "/dashboard/student/announcements",
      icon: Megaphone,
      color: "bg-purple-50 text-brand-primary",
    },
    {
      label: "Profile & DPDP",
      href: "/dashboard/student/privacy",
      icon: ShieldCheck,
      color: "bg-slate-100 text-slate-700",
    },
  ].filter((t) =>
    searchQuery.trim()
      ? t.label.toLowerCase().includes(searchQuery.trim().toLowerCase())
      : true
  );

  return (
    <div className="space-y-6">
      {/* Greeting + Notification Bell */}
      <div className="liquid-glass rounded-3xl p-5 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-primary">
            Assalamu Alaikum
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            {userName}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {children.length > 1
              ? `${children.length} children linked • Switch students below`
              : `${current.profile.name} • ${current.classInfo?.name || "Madrasa"}`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/student/announcements"
            aria-label="Messages and Notices"
            className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white/90 text-slate-700 hover:text-brand-primary transition shadow-sm"
          >
            <Bell className="h-5 w-5" />
            {announcements.length > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-accent px-1 text-[10px] font-bold text-slate-950 shadow">
                {announcements.length}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="h-4 w-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search Attendance, Hifz, Fees, Timetable, Results..."
          className="liquid-glass w-full rounded-2xl pl-11 pr-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-primary/25"
        />
      </div>

      {/* Direct Student Switcher on Dashboard */}
      {children.length > 1 && (
        <div className="liquid-glass rounded-2xl p-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-primary mr-1">
            <Users className="h-4 w-4" />
            Switch Child:
          </span>
          <button
            type="button"
            onClick={() => setSelectedView("all")}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
              selectedView === "all"
                ? "bg-brand-primary text-white shadow-sm"
                : "bg-white/80 border border-slate-200 text-slate-700 hover:bg-white"
            }`}
          >
            All Children ({children.length})
          </button>
          {children.map((child, idx) => (
            <button
              key={child.profile.id}
              type="button"
              onClick={() => {
                setSelectedView(idx);
                setStatusFilter("all");
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                selectedView === idx
                  ? "bg-brand-primary text-white shadow-sm"
                  : "bg-white/80 border border-slate-200 text-slate-700 hover:bg-white"
              }`}
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                  selectedView === idx
                    ? "bg-brand-accent text-slate-950"
                    : "bg-brand-primary-soft text-brand-primary"
                }`}
              >
                {child.profile.name.slice(0, 1).toUpperCase()}
              </span>
              {child.profile.name} ({child.profile.rollNumber})
            </button>
          ))}
        </div>
      )}

      {/* Academics & Services Tile Grid (3 Columns Mobile, 5 Columns Desktop) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Academics &amp; Services</h2>
          <Link
            href="/dashboard/student/fees"
            className="text-xs font-semibold text-brand-primary hover:underline"
          >
            Fee Due: ₹{familySummary.totalBalance.toLocaleString("en-IN")}
          </Link>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-3">
          {quickTiles.map((tile) => {
            const Icon = tile.icon;
            const isAnchor = tile.href.startsWith("#");
            if (isAnchor) {
              return (
                <a
                  key={tile.label}
                  href={tile.href}
                  onClick={tile.onClick}
                  className="liquid-glass rounded-2xl p-3 flex flex-col items-center justify-center gap-2 text-center hover:scale-[1.02] transition"
                >
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-2xl ${tile.color}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-[11px] font-semibold text-slate-800 leading-tight">
                    {tile.label}
                  </span>
                </a>
              );
            }
            return (
              <Link
                key={tile.label}
                href={tile.href}
                className="liquid-glass rounded-2xl p-3 flex flex-col items-center justify-center gap-2 text-center hover:scale-[1.02] transition"
              >
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl ${tile.color}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-semibold text-slate-800 leading-tight">
                  {tile.label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {announcements.length > 0 && (
        <Link
          href="/dashboard/student/announcements"
          className="liquid-glass flex items-center justify-between gap-3 rounded-2xl border-brand-accent-border bg-brand-accent-soft/70 px-4 py-3 text-sm hover:bg-brand-accent-soft transition"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-accent text-slate-950">
              <Megaphone className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase text-amber-900">
                  Latest Notice
                </span>
                {announcements.length > 1 && (
                  <span className="text-[11px] text-amber-800">
                    (+{announcements.length - 1} more)
                  </span>
                )}
              </div>
              <p className="truncate font-semibold text-slate-900">
                {announcements[0].title}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 shrink-0 text-xs font-bold text-brand-primary">
            Open Messages <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
      )}

      {/* ALL CHILDREN COMBINED SUMMARY VIEW */}
      {isAllView ? (
        <div className="space-y-6">
          <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
              <div className="text-xs font-semibold text-brand-primary">
                Combined Attendance
              </div>
              <div className="mt-1 text-2xl font-extrabold text-emerald-900">
                {familySummary.overallAttendanceRate}%
              </div>
              <div className="text-[11px] text-emerald-800 mt-0.5">
                Across {familySummary.childCount} children
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">Combined Total Fee</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                ₹{familySummary.totalFee.toLocaleString("en-IN")}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">All siblings</div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-semibold text-brand-primary">Combined Paid</div>
              <div className="mt-1 text-2xl font-bold text-emerald-900">
                ₹{familySummary.totalPaid.toLocaleString("en-IN")}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Verified payments</div>
            </div>

            <div className="rounded-2xl border border-red-200 bg-red-50/50 p-4">
              <div className="text-xs font-semibold text-red-700">Combined Balance</div>
              <div className="mt-1 text-2xl font-bold text-red-900">
                ₹{familySummary.totalBalance.toLocaleString("en-IN")}
              </div>
              <div className="text-[11px] text-red-700 mt-0.5">
                {familySummary.childrenWithOverdue > 0
                  ? `${familySummary.childrenWithOverdue} child(ren) overdue`
                  : "No overdue fees"}
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {familySummary.children.map((child, idx) => (
              <div
                key={child.studentId}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 hover:border-emerald-300 transition"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                        {child.rollNumber}
                      </span>
                      <h2 className="font-bold text-slate-900">{child.studentName}</h2>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{child.className}</p>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                    {child.attendanceRate}% Attendance
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 border border-slate-100 p-3 text-xs">
                  <div>
                    <div className="text-slate-500">Fee</div>
                    <div className="font-bold text-slate-900">
                      ₹{child.totalFee.toLocaleString("en-IN")}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Paid</div>
                    <div className="font-bold text-brand-primary">
                      ₹{child.totalPaid.toLocaleString("en-IN")}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Balance</div>
                    <div
                      className={`font-bold ${
                        child.totalBalance > 0 ? "text-red-700" : "text-slate-900"
                      }`}
                    >
                      ₹{child.totalBalance.toLocaleString("en-IN")}
                    </div>
                  </div>
                </div>

                {children[idx]?.hifzSummary.totalEntries > 0 && (
                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 px-3 py-2 text-xs text-emerald-900 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <BookOpen className="h-3.5 w-3.5 text-brand-primary" />
                      Hifz/Tilawah: {children[idx].hifzSummary.totalPages} pages
                    </span>
                    {children[idx].hifzSummary.latestSabaq && (
                      <span className="truncate text-brand-primary">
                        Sabaq: {children[idx].hifzSummary.latestSabaq}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  {child.hasOverdue ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                      <AlertTriangle className="h-3.5 w-3.5" /> Overdue fee
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500">
                      {child.presentDays}/{child.totalDays} days attended
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedView(idx);
                      setStatusFilter("all");
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline cursor-pointer"
                  >
                    View Attendance &amp; Profile
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* SINGLE CHILD DETAILED VIEW */
        <>
          {/* Attendance Summary */}
          <div id="attendance-section" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-brand-primary">
                Attendance Rate
              </div>
              <div className="mt-1 text-3xl font-extrabold text-emerald-900">
                {current.summary.attendanceRate}%
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-emerald-200 overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full"
                  style={{ width: `${current.summary.attendanceRate}%` }}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-brand-primary">
                <CheckCircle2 className="h-4 w-4" /> Present
              </div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {current.summary.present}
              </div>
              <div className="text-xs text-slate-500">
                out of {current.summary.total} days
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-600">
                <Clock className="h-4 w-4" /> Late
              </div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {current.summary.late}
              </div>
              <div className="text-xs text-slate-500">days arrived late</div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-red-600">
                <XCircle className="h-4 w-4" /> Absent
              </div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {current.summary.absent}
              </div>
              <div className="text-xs text-slate-500">unexcused absences</div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-600">
                <FileCheck2 className="h-4 w-4" /> Excused
              </div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {current.summary.excused}
              </div>
              <div className="text-xs text-slate-500">approved leaves</div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <User className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {current.profile.name}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Roll No: {current.profile.rollNumber}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                Active Student
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
              <div>
                <div className="text-xs text-slate-500">Class / Batch</div>
                <div className="font-medium text-slate-900 flex items-center gap-1.5 mt-0.5">
                  <BookOpen className="h-3.5 w-3.5 text-emerald-600" />
                  {current.classInfo?.name || "Unassigned"}
                </div>
                {current.classInfo?.schedule && (
                  <div className="text-xs text-slate-500 mt-0.5">
                    {current.classInfo.schedule}
                  </div>
                )}
              </div>

              <div>
                <div className="text-xs text-slate-500">Assigned Teacher</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {current.classInfo?.teacherName || "—"}
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500">Guardian</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {current.profile.guardianName || "—"}
                </div>
                {current.profile.guardianPhone && (
                  <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                    <Phone className="h-3 w-3" /> {current.profile.guardianPhone}
                  </div>
                )}
              </div>

              <div>
                <div className="text-xs text-slate-500">Date of Birth</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {current.profile.dateOfBirth || "—"}
                </div>
              </div>

              <div className="sm:col-span-2">
                <div className="text-xs text-slate-500">Address</div>
                <div className="font-medium text-slate-900 flex items-center gap-1 mt-0.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{current.profile.address || "—"}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900">
                Attendance Records — {current.profile.name}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {["all", "present", "late", "absent", "excused"].map((status) => (
                  <button
                    key={status}
                    onClick={() => setStatusFilter(status)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition cursor-pointer ${
                      statusFilter === status
                        ? "bg-brand-primary text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>

            {filteredRecords.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No attendance records found for this filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Class</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Recorded By</th>
                      <th className="px-5 py-3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRecords.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-800">
                          {rec.date}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-600">
                          {rec.className}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                              rec.status === "present"
                                ? "bg-emerald-100 text-emerald-800"
                                : rec.status === "late"
                                ? "bg-amber-100 text-amber-800"
                                : rec.status === "excused"
                                ? "bg-sky-100 text-sky-800"
                                : "bg-red-100 text-red-800"
                            }`}
                          >
                            {rec.status}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-600">
                          {rec.markedByName || "Teacher"}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-500">
                          {rec.remarks || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Hifz & Tilawah Progress */}
          <div id="hifz-section" className="liquid-glass rounded-2xl overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-brand-primary" />
                <div>
                  <h2 className="font-bold text-slate-900">Hifz &amp; Tilawah Progress</h2>
                  <p className="text-xs text-slate-500">
                    Daily Sabaq, Sabqi, Manzil, and pages recorded by Usthad
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 font-semibold text-emerald-800">
                  {current.hifzSummary.totalEntries} logs
                </span>
                <span className="rounded-full bg-sky-50 border border-sky-200 px-2.5 py-1 font-semibold text-sky-800">
                  {current.hifzSummary.totalPages} total pages
                </span>
              </div>
            </div>

            {current.hifzRecords.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No Hifz or Tilawah entries recorded yet.
              </div>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-3 p-4 border-b border-slate-100 bg-slate-50/70 text-xs">
                  <div className="rounded-xl bg-white border border-slate-200 p-3">
                    <div className="text-slate-500 font-medium">Latest Sabaq</div>
                    <div className="mt-1 font-bold text-slate-900">
                      {current.hifzSummary.latestSabaq || "—"}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white border border-slate-200 p-3">
                    <div className="text-slate-500 font-medium">Latest Sabqi</div>
                    <div className="mt-1 font-bold text-slate-900">
                      {current.hifzSummary.latestSabqi || "—"}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white border border-slate-200 p-3">
                    <div className="text-slate-500 font-medium">Latest Manzil</div>
                    <div className="mt-1 font-bold text-slate-900">
                      {current.hifzSummary.latestManzil || "—"}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-5 py-3">Date</th>
                        <th className="px-5 py-3">Track</th>
                        <th className="px-5 py-3">Sabaq / Sabqi / Manzil</th>
                        <th className="px-5 py-3">Pages</th>
                        <th className="px-5 py-3">Quality</th>
                        <th className="px-5 py-3">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {current.hifzRecords.slice(0, 20).map((rec) => (
                        <tr key={rec.id} className="hover:bg-slate-50">
                          <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                            {rec.date}
                          </td>
                          <td className="px-5 py-3 text-xs font-semibold uppercase text-slate-600">
                            {rec.trackType}
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-700 space-y-0.5">
                            {rec.sabaq && (
                              <div>
                                <span className="font-semibold text-slate-900">Sabaq:</span>{" "}
                                {rec.sabaq}
                              </div>
                            )}
                            {rec.sabqi && (
                              <div>
                                <span className="font-semibold text-slate-900">Sabqi:</span>{" "}
                                {rec.sabqi}
                              </div>
                            )}
                            {rec.manzil && (
                              <div>
                                <span className="font-semibold text-slate-900">Manzil:</span>{" "}
                                {rec.manzil}
                              </div>
                            )}
                            {!rec.sabaq && !rec.sabqi && !rec.manzil && "—"}
                          </td>
                          <td className="px-5 py-3 text-xs font-semibold text-slate-800">
                            {rec.pages > 0 ? rec.pages : "—"}
                          </td>
                          <td className="px-5 py-3">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                rec.quality === "excellent"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : rec.quality === "good"
                                  ? "bg-sky-100 text-sky-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {rec.quality === "needs_practice"
                                ? "Needs Practice"
                                : rec.quality === "excellent"
                                ? "Excellent"
                                : "Good"}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-500">
                            {rec.remarks || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* Prayer, Dua & Behaviour Log */}
          <div id="tarbiyah-section" className="liquid-glass rounded-2xl overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2">
                <HeartHandshake className="h-5 w-5 text-brand-primary" />
                <div>
                  <h2 className="font-bold text-slate-900">
                    Prayer, Dua &amp; Behaviour
                  </h2>
                  <p className="text-xs text-slate-500">
                    Daily Salah, Dua memorization, and Usthad behaviour observations
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 font-semibold text-emerald-800">
                  Avg {current.tarbiyahSummary.avgPrayersPerDay} / 5 prayers
                </span>
                <span className="rounded-full bg-sky-50 border border-sky-200 px-2.5 py-1 font-semibold text-sky-800">
                  {current.tarbiyahSummary.duasMemorizedCount} Duas memorized
                </span>
              </div>
            </div>

            {current.tarbiyahRecords.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No Prayer, Dua, or Behaviour logs recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Salah</th>
                      <th className="px-5 py-3">Dua</th>
                      <th className="px-5 py-3">Behaviour</th>
                      <th className="px-5 py-3">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {current.tarbiyahRecords.slice(0, 20).map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50">
                        <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                          {rec.date}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-700">
                          {rec.salahStatus === "all_five"
                            ? "All 5 Prayers"
                            : rec.salahStatus === "partial"
                            ? `${rec.prayersCompleted} / 5 Prayers`
                            : rec.salahStatus === "missed"
                            ? "Missed"
                            : "—"}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-700">
                          {rec.duaTopic ? (
                            <div>
                              <span className="font-semibold">{rec.duaTopic}</span>{" "}
                              <span className="text-slate-500 capitalize">
                                ({rec.duaStatus.replace("_", " ")})
                              </span>
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              rec.behaviour === "exemplary"
                                ? "bg-emerald-100 text-emerald-800"
                                : rec.behaviour === "good"
                                ? "bg-sky-100 text-sky-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {rec.behaviour === "needs_guidance"
                              ? "Needs Guidance"
                              : rec.behaviour === "exemplary"
                              ? "Exemplary"
                              : "Good"}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-500">
                          {rec.behaviourNote || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
