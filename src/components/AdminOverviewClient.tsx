"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Users,
  BookOpen,
  UserPlus,
  Plus,
  Loader2,
  CheckCircle2,
  GraduationCap,
  BarChart3,
  Wallet,
  UserCog,
  Megaphone,
  Clock,
  ShieldAlert,
  ArrowRight,
  ClipboardCheck,
} from "lucide-react";
import {
  AppUser,
  ClassDoc,
  createClass,
  createTeacherAccount,
  fetchInstitutionOverview,
  TenantDoc,
  updateTenantPlan,
} from "@/lib/firestore-service";

interface AdminOverviewClientProps {
  tenantId: string;
}

const ADMIN_QUICK_TILES = [
  {
    href: "/dashboard/admin/attendance",
    label: "Attendance Reports",
    desc: "Monthly % & CSV",
    icon: BarChart3,
    badgeBg: "bg-brand-primary-soft text-brand-primary",
  },
  {
    href: "/dashboard/admin/fees",
    label: "Fee Management",
    desc: "Plans & collections",
    icon: Wallet,
    badgeBg: "bg-brand-accent-soft text-amber-800",
  },
  {
    href: "/dashboard/teacher/students",
    label: "Students",
    desc: "Admissions & PINs",
    icon: GraduationCap,
    badgeBg: "bg-sky-50 text-sky-700",
  },
  {
    href: "/dashboard/admin/staff",
    label: "Staff & Leave",
    desc: "Teachers & classes",
    icon: UserCog,
    badgeBg: "bg-emerald-50 text-emerald-700",
  },
  {
    href: "/dashboard/admin/announcements",
    label: "Notices",
    desc: "Broadcast updates",
    icon: Megaphone,
    badgeBg: "bg-rose-50 text-rose-700",
  },
  {
    href: "/dashboard/teacher/timetable",
    label: "Timetable",
    desc: "Weekly schedule",
    icon: Clock,
    badgeBg: "bg-indigo-50 text-indigo-700",
  },
  {
    href: "/dashboard/admin/security",
    label: "Security & DPDP",
    desc: "Audit & privacy",
    icon: ShieldAlert,
    badgeBg: "bg-slate-100 text-slate-700",
  },
  {
    href: "/dashboard/teacher",
    label: "Mark Attendance",
    desc: "Daily class roll",
    icon: ClipboardCheck,
    badgeBg: "bg-teal-50 text-teal-700",
  },
];

export default function AdminOverviewClient({ tenantId }: AdminOverviewClientProps) {
  const [tenant, setTenant] = useState<TenantDoc | null>(null);
  const [teachers, setTeachers] = useState<Array<AppUser & { classCount: number }>>([]);
  const [classes, setClasses] = useState<ClassDoc[]>([]);
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalTeachers: 0,
    totalClasses: 0,
    totalRecords: 0,
    attendedRecords: 0,
  });
  const [loading, setLoading] = useState(true);

  const [teacherForm, setTeacherForm] = useState({ name: "", email: "", password: "" });
  const [classForm, setClassForm] = useState({ name: "", schedule: "", teacherId: "" });
  const [feedback, setFeedback] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchInstitutionOverview(tenantId);
      setTenant(data.tenant);
      setTeachers(data.teachers);
      setClasses(data.classes);
      setStats(data.stats);
      if (data.teachers.length > 0 && !classForm.teacherId) {
        setClassForm((prev) => ({ ...prev, teacherId: data.teachers[0].uid }));
      }
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleAddTeacher(e: React.FormEvent) {
    e.preventDefault();
    setFeedback("");
    try {
      const created = await createTeacherAccount(tenantId, teacherForm);
      setTeacherForm({ name: "", email: "", password: "" });
      setFeedback(`Teacher "${created.name}" created in Firebase Auth & Firestore.`);
      loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Could not create teacher.");
    }
  }

  async function handleAddClass(e: React.FormEvent) {
    e.preventDefault();
    setFeedback("");
    const teacher = teachers.find((t) => t.uid === classForm.teacherId);
    const created = await createClass(tenantId, {
      name: classForm.name,
      schedule: classForm.schedule,
      teacherId: classForm.teacherId,
      teacherName: teacher?.name || "Unassigned",
    });
    setClassForm({ name: "", schedule: "", teacherId: classForm.teacherId });
    setFeedback(`Class "${created.name}" created.`);
    loadAll();
  }

  async function handlePlanChange(plan: "starter" | "pro" | "enterprise") {
    await updateTenantPlan(tenantId, plan);
    setFeedback(`Workspace plan updated to ${plan.toUpperCase()}.`);
    loadAll();
  }

  if (loading || !tenant) {
    return (
      <div className="p-12 text-center text-sm text-slate-600 flex flex-col items-center justify-center gap-3">
        <img src="/brand/mark.svg" alt="Madrasati" className="h-10 w-auto animate-pulse" />
        <div className="flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-brand-primary" />
          <span>Loading workspace overview...</span>
        </div>
      </div>
    );
  }

  const overallRate =
    stats.totalRecords > 0
      ? Math.round((stats.attendedRecords / stats.totalRecords) * 100)
      : 100;

  const maxClassStudents = Math.max(
    1,
    ...classes.map((c) => c.studentCount || 0)
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="liquid-glass rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-primary-soft border border-brand-primary-border px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-brand-primary">
            Madrasa Control Center
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {tenant.name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Madrasa Code: <span className="font-mono font-semibold text-brand-primary">{tenant.slug}</span> •
            Everything at a glance
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 mr-1">Plan:</span>
          {(["starter", "pro", "enterprise"] as const).map((plan) => (
            <button
              key={plan}
              onClick={() => handlePlanChange(plan)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold uppercase transition cursor-pointer ${
                tenant.plan === plan
                  ? "bg-brand-primary text-white shadow-sm"
                  : "border border-slate-200 bg-white/80 text-slate-600 hover:bg-white"
              }`}
            >
              {plan}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 backdrop-blur px-4 py-3 text-sm font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {feedback}
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <div className="liquid-glass rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500">Active Students</div>
            <div className="mt-1 text-2xl sm:text-3xl font-extrabold text-slate-900">
              {stats.totalStudents}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Enrolled learners</div>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-primary-soft text-brand-primary">
            <GraduationCap className="h-5 w-5" />
          </span>
        </div>

        <div className="liquid-glass rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500">Teachers</div>
            <div className="mt-1 text-2xl sm:text-3xl font-extrabold text-slate-900">
              {stats.totalTeachers}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Active staff</div>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-700">
            <Users className="h-5 w-5" />
          </span>
        </div>

        <div className="liquid-glass rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500">Classes</div>
            <div className="mt-1 text-2xl sm:text-3xl font-extrabold text-slate-900">
              {stats.totalClasses}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Running batches</div>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-accent-soft text-amber-800">
            <BookOpen className="h-5 w-5" />
          </span>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-brand-primary to-brand-primary-dark text-white p-4 sm:p-5 shadow-md flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-white/80">Attendance Rate</div>
            <div className="mt-1 text-2xl sm:text-3xl font-extrabold text-white">
              {overallRate}%
            </div>
            <div className="text-[11px] text-brand-accent-on-purple font-semibold mt-0.5">
              {stats.attendedRecords} / {stats.totalRecords} logs
            </div>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-brand-accent-on-purple">
            <BarChart3 className="h-5 w-5" />
          </span>
        </div>
      </div>

      {/* Reports & Quick Modules Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Class Enrollment & Capacity Visual Report */}
        <div className="lg:col-span-6 liquid-glass rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Class Strength Overview
              </h2>
              <p className="text-xs text-slate-500">
                Students enrolled across each Madrasa class
              </p>
            </div>
            <Link
              href="/dashboard/admin/attendance"
              className="inline-flex items-center gap-1 text-xs font-bold text-brand-primary hover:underline"
            >
              Full Report <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {classes.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              Create your first class below to see class analytics.
            </div>
          ) : (
            <div className="space-y-3">
              {classes.map((cls) => {
                const count = cls.studentCount || 0;
                const pct = Math.max(8, Math.round((count / maxClassStudents) * 100));
                return (
                  <div key={cls.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800 truncate">
                        {cls.name}
                      </span>
                      <span className="font-bold text-brand-primary shrink-0">
                        {count} student{count === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-brand-primary to-brand-accent transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Quick Modules Grid */}
        <div className="lg:col-span-6 liquid-glass rounded-3xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Quick Access Modules
            </h2>
            <p className="text-xs text-slate-500">
              Jump directly to any Madrasa operation
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {ADMIN_QUICK_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <Link
                  key={tile.href}
                  href={tile.href}
                  className="group rounded-2xl border border-slate-100 bg-white/85 p-3 text-center hover:border-brand-primary-border hover:shadow-md transition flex flex-col items-center gap-2"
                >
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${tile.badgeBg} group-hover:scale-105 transition`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="text-xs font-bold text-slate-900 leading-tight">
                      {tile.label}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {tile.desc}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* Teachers & Classes Setup */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="liquid-glass rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Users className="h-4 w-4 text-brand-primary" />
              Teachers ({teachers.length})
            </div>
            <Link
              href="/dashboard/admin/staff"
              className="text-xs font-semibold text-brand-primary hover:underline"
            >
              Manage Staff →
            </Link>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-100 bg-white/70 rounded-2xl overflow-hidden">
            {teachers.map((t) => (
              <div key={t.uid} className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                <div>
                  <div className="font-semibold text-slate-900">{t.name}</div>
                  <div className="text-xs text-slate-500">{t.email}</div>
                </div>
                <span className="rounded-lg bg-brand-primary-soft px-2.5 py-0.5 text-xs font-semibold text-brand-primary">
                  {t.classCount} classes
                </span>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddTeacher} className="pt-2 border-t border-slate-100 space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Invite / Add Teacher
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Teacher Name"
                value={teacherForm.name}
                onChange={(e) => setTeacherForm({ ...teacherForm, name: e.target.value })}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
              />
              <input
                type="email"
                required
                placeholder="Email"
                value={teacherForm.email}
                onChange={(e) => setTeacherForm({ ...teacherForm, email: e.target.value })}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Temp Password (default: teacher123)"
                value={teacherForm.password}
                onChange={(e) => setTeacherForm({ ...teacherForm, password: e.target.value })}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:bg-brand-primary-hover cursor-pointer"
              >
                <UserPlus className="h-4 w-4" /> Add
              </button>
            </div>
          </form>
        </div>

        <div className="liquid-glass rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <BookOpen className="h-4 w-4 text-brand-primary" />
            Classes &amp; Batches ({classes.length})
          </div>

          <div className="divide-y divide-slate-100 border border-slate-100 bg-white/70 rounded-2xl overflow-hidden">
            {classes.map((c) => (
              <div key={c.id} className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                <div>
                  <div className="font-semibold text-slate-900">{c.name}</div>
                  <div className="text-xs text-slate-500">
                    {c.schedule || "No schedule"} • {c.teacherName || "Unassigned"}
                  </div>
                </div>
                <span className="rounded-lg bg-brand-accent-soft px-2.5 py-0.5 text-xs font-bold text-amber-900">
                  {c.studentCount || 0} students
                </span>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddClass} className="pt-2 border-t border-slate-100 space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Create New Class
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Class Name (e.g. Quran Nazira)"
                value={classForm.name}
                onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
              />
              <input
                type="text"
                placeholder="Schedule (e.g. Mon-Fri 4 PM)"
                value={classForm.schedule}
                onChange={(e) => setClassForm({ ...classForm, schedule: e.target.value })}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <select
                value={classForm.teacherId}
                onChange={(e) => setClassForm({ ...classForm, teacherId: e.target.value })}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
              >
                <option value="">Assign Teacher (Optional)</option>
                {teachers.map((t) => (
                  <option key={t.uid} value={t.uid}>
                    {t.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:bg-brand-primary-hover cursor-pointer"
              >
                <Plus className="h-4 w-4" /> Create
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="liquid-glass rounded-2xl p-4 flex items-center gap-3 text-xs text-slate-600">
        <Building2 className="h-5 w-5 text-brand-primary shrink-0" />
        <span>
          All data in this workspace is isolated to <strong>{tenant.name}</strong> in Cloud
          Firestore with role-based security rules.
        </span>
      </div>
    </div>
  );
}
