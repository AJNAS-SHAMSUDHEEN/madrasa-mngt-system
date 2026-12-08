"use client";

import { useEffect, useState } from "react";
import {
  Building2,
  Plus,
  Loader2,
  CheckCircle2,
  ShieldAlert,
  Trash2,
  AlertTriangle,
  X,
} from "lucide-react";
import {
  deleteTenantAndAllData,
  fetchAllTenantsForSuperAdmin,
  provisionTenantBySuperAdmin,
  TenantDoc,
  updateTenantBySuperAdmin,
} from "@/lib/firestore-service";

interface TenantWithCounts extends TenantDoc {
  studentCount: number;
  teacherCount: number;
  classCount: number;
  attendanceCount: number;
}

interface Summary {
  totalTenants: number;
  activeTenants: number;
  totalStudents: number;
  totalAttendance: number;
}

export default function SuperAdminClient() {
  const [tenants, setTenants] = useState<TenantWithCounts[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [form, setForm] = useState({
    organizationName: "",
    adminName: "",
    adminEmail: "",
    password: "",
    plan: "pro" as "starter" | "pro" | "enterprise",
  });

  // Double-check delete modal state (Building Stage)
  const [deleteTarget, setDeleteTarget] = useState<TenantWithCounts | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const [confirmAck, setConfirmAck] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function loadTenants() {
    setLoading(true);
    try {
      const data = await fetchAllTenantsForSuperAdmin();
      setTenants(data.tenants);
      setSummary(data.summary);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadTenants();
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  async function handleCreateTenant(e: React.FormEvent) {
    e.preventDefault();
    setFeedback("");
    setErrorMsg("");
    try {
      const created = await provisionTenantBySuperAdmin(form);
      setForm({
        organizationName: "",
        adminName: "",
        adminEmail: "",
        password: "",
        plan: "pro",
      });
      setFeedback(`Workspace "${created.name}" provisioned (${created.slug}).`);
      loadTenants();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to provision workspace.");
    }
  }

  async function updateTenant(
    tenantId: string,
    patch: Partial<Pick<TenantDoc, "plan" | "status">>
  ) {
    setFeedback("");
    setErrorMsg("");
    await updateTenantBySuperAdmin(tenantId, patch);
    setFeedback("Institution workspace updated.");
    loadTenants();
  }

  async function handleConfirmDelete(e: React.FormEvent) {
    e.preventDefault();
    if (!deleteTarget) return;
    if (confirmText.trim() !== deleteTarget.slug || !confirmAck) return;

    setDeleting(true);
    setFeedback("");
    setErrorMsg("");
    try {
      const deletedCount = await deleteTenantAndAllData(deleteTarget.id);
      setFeedback(
        `Deleted "${deleteTarget.name}" (${deleteTarget.slug}) and ${deletedCount} Firestore document(s).`
      );
      setDeleteTarget(null);
      setConfirmText("");
      setConfirmAck(false);
      loadTenants();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Could not complete full deletion. Check Firestore rules or Admin SDK."
      );
      setDeleting(false);
    }
  }

  if (loading || !summary) {
    return (
      <div className="p-12 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading SaaS platform overview from Firestore...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Super Admin Platform Console</h1>
        <p className="text-sm text-slate-600">
          Manage all institution workspaces, SaaS plans, and tenant statuses in Cloud Firestore.
        </p>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Total Institutions</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{summary.totalTenants}</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="text-xs font-semibold text-brand-primary">Active Workspaces</div>
          <div className="mt-1 text-2xl font-bold text-emerald-900">{summary.activeTenants}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Total Students</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{summary.totalStudents}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Status</div>
          <div className="mt-1 text-sm font-bold text-amber-700">Building Stage</div>
        </div>
      </div>

      <form
        onSubmit={handleCreateTenant}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
      >
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <Building2 className="h-4 w-4 text-emerald-600" />
          Provision New Institution Workspace
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="text"
            required
            placeholder="Institution Name"
            value={form.organizationName}
            onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Admin Full Name"
            value={form.adminName}
            onChange={(e) => setForm({ ...form, adminName: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="email"
            required
            placeholder="Admin Email"
            value={form.adminEmail}
            onChange={(e) => setForm({ ...form, adminEmail: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={form.plan}
            onChange={(e) =>
              setForm({
                ...form,
                plan: e.target.value as "starter" | "pro" | "enterprise",
              })
            }
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="starter">Starter</option>
            <option value="pro">Pro</option>
            <option value="enterprise">Enterprise</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-primary cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Create Workspace
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 font-bold text-slate-900">
          Institution Workspaces ({tenants.length})
        </div>
        <div className="divide-y divide-slate-100">
          {tenants.map((t) => (
            <div
              key={t.id}
              className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70"
            >
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="font-bold text-slate-900">{t.name}</h3>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                    {t.slug}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                      t.status === "active"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Admin: <strong className="text-slate-700">{t.adminEmail || "—"}</strong> •{" "}
                  {t.studentCount} students • {t.teacherCount} teachers • {t.classCount} classes
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={t.plan}
                  onChange={(e) =>
                    updateTenant(t.id, {
                      plan: e.target.value as "starter" | "pro" | "enterprise",
                    })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold uppercase text-slate-700"
                >
                  <option value="starter">Starter</option>
                  <option value="pro">Pro</option>
                  <option value="enterprise">Enterprise</option>
                </select>

                <button
                  type="button"
                  onClick={() =>
                    updateTenant(t.id, {
                      status: t.status === "active" ? "suspended" : "active",
                    })
                  }
                  className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    t.status === "active"
                      ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                      : "border-emerald-200 bg-emerald-50 text-brand-primary hover:bg-emerald-100"
                  }`}
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {t.status === "active" ? "Suspend" : "Activate"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDeleteTarget(t);
                    setConfirmText("");
                    setConfirmAck(false);
                  }}
                  title="Delete Madrasa (Building Stage)"
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Double-Check Delete Modal (Building Stage Only) */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-red-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-red-700 font-bold">
                <AlertTriangle className="h-5 w-5 shrink-0" />
                <span>Delete Madrasa Workspace</span>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900 space-y-1.5">
              <p className="font-bold">
                Building-Stage Destructive Action — Double Check Required
              </p>
              <p>
                This will permanently delete <strong>{deleteTarget.name}</strong> and all its
                Firestore records (classes, students, attendance, parent links, and fee
                records). This cannot be undone.
              </p>
            </div>

            <form onSubmit={handleConfirmDelete} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Type the Madrasa code{" "}
                  <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-red-700">
                    {deleteTarget.slug}
                  </span>{" "}
                  to confirm:
                </label>
                <input
                  type="text"
                  required
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder={deleteTarget.slug}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono focus:border-red-500 focus:outline-none"
                />
              </div>

              <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmAck}
                  onChange={(e) => setConfirmAck(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I understand all Firestore data for this Madrasa will be permanently deleted.
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    deleting || confirmText.trim() !== deleteTarget.slug || !confirmAck
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                >
                  {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Permanently Delete Madrasa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
