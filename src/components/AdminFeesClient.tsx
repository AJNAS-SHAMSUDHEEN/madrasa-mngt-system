"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell,
  Check,
  Loader2,
  MessageCircle,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Settings,
  Wallet,
  X,
} from "lucide-react";
import {
  ClassDoc,
  fetchClasses,
  fetchStudents,
  StudentProfileDoc,
} from "@/lib/firestore-service";
import {
  createFeePlan,
  FeeCorrectionDoc,
  FeePaymentDoc,
  FeePlanDoc,
  FeeRecordDoc,
  FeeSettingsDoc,
  fetchFeeCorrections,
  fetchFeePaymentsForAdmin,
  fetchFeePlans,
  fetchFeeRecordsForAdmin,
  fetchStudentFeeAssignments,
  generateFeeRecordsForPlan,
  getOrInitFeeSettings,
  reverseVerifiedPayment,
  StudentFeeAssignmentDoc,
  updateFeePlan,
  updateFeeSettings,
  upsertStudentFeeAssignment,
  verifyOrRejectPayment,
} from "@/lib/fee-service";
import {
  computeFeeReportSummary,
  ExcessPaymentPolicy,
  FeeCategory,
  FeeFrequency,
} from "@/lib/fee-logic";
import FeeStatusBadge from "@/components/FeeStatusBadge";
import RecordPaymentModal from "@/components/RecordPaymentModal";
import WhatsAppReminderModal from "@/components/WhatsAppReminderModal";
import PaymentReceiptModal from "@/components/PaymentReceiptModal";

interface AdminFeesClientProps {
  tenantId: string;
  tenantName: string;
  adminUid: string;
  adminName: string;
}

export default function AdminFeesClient({
  tenantId,
  tenantName,
  adminUid,
  adminName,
}: AdminFeesClientProps) {
  const [tab, setTab] = useState<"overview" | "plans" | "students">("overview");
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [classes, setClasses] = useState<ClassDoc[]>([]);
  const [students, setStudents] = useState<StudentProfileDoc[]>([]);
  const [plans, setPlans] = useState<FeePlanDoc[]>([]);
  const [assignments, setAssignments] = useState<StudentFeeAssignmentDoc[]>([]);
  const [records, setRecords] = useState<FeeRecordDoc[]>([]);
  const [payments, setPayments] = useState<FeePaymentDoc[]>([]);
  const [corrections, setCorrections] = useState<FeeCorrectionDoc[]>([]);
  const [settings, setSettings] = useState<FeeSettingsDoc | null>(null);

  // Filters
  const [classFilter, setClassFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [periodFilter, setPeriodFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [search, setSearch] = useState("");

  // Fee Plan creation
  const [planForm, setPlanForm] = useState({
    name: "",
    category: "monthly" as FeeCategory,
    classId: "",
    amount: "",
    frequency: "monthly" as FeeFrequency,
    dueDayOfMonth: "10",
    academicYear: "2026-27",
    description: "",
    allowInstallments: false,
    installmentCount: "3",
  });
  const [genPeriod, setGenPeriod] = useState(() => new Date().toISOString().slice(0, 7));

  // Discount / Custom Assignment modal
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({
    studentId: "",
    planId: "",
    customAmount: "",
    discountAmount: "0",
    discountReason: "",
  });

  // Modals
  const [payTarget, setPayTarget] = useState<FeeRecordDoc | null>(null);
  const [waTarget, setWaTarget] = useState<FeeRecordDoc | null>(null);
  const [receiptTarget, setReceiptTarget] = useState<{
    payment: FeePaymentDoc;
    balance?: number;
  } | null>(null);
  const [reverseTarget, setReverseTarget] = useState<FeePaymentDoc | null>(null);
  const [reverseReason, setReverseReason] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cls, stu, pls, asg, recs, pays, corrs, cfg] = await Promise.all([
        fetchClasses(tenantId),
        fetchStudents(tenantId),
        fetchFeePlans(tenantId),
        fetchStudentFeeAssignments(tenantId),
        fetchFeeRecordsForAdmin(tenantId),
        fetchFeePaymentsForAdmin(tenantId),
        fetchFeeCorrections(tenantId),
        getOrInitFeeSettings(tenantId),
      ]);
      setClasses(cls);
      setStudents(stu);
      setPlans(pls);
      setAssignments(asg);
      setRecords(recs);
      setPayments(pays);
      setCorrections(corrs);
      setSettings(cfg);
      if (stu.length > 0 && !assignForm.studentId) {
        setAssignForm((p) => ({ ...p, studentId: stu[0].id }));
      }
      if (pls.length > 0 && !assignForm.planId) {
        setAssignForm((p) => ({ ...p, planId: pls[0].id }));
      }
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAll]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (classFilter && r.classId !== classFilter) return false;
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
      if (periodFilter && !r.feePeriod.includes(periodFilter)) return false;
      if (yearFilter && !r.academicYear.includes(yearFilter)) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (
          !r.studentName.toLowerCase().includes(q) &&
          !r.rollNumber.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [records, classFilter, statusFilter, categoryFilter, periodFilter, yearFilter, search]);

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      if (classFilter && p.classId !== classFilter) return false;
      if (dateFrom && p.paymentDate < dateFrom) return false;
      if (dateTo && p.paymentDate > dateTo) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (
          !p.studentName.toLowerCase().includes(q) &&
          !p.receiptNumber.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [payments, classFilter, dateFrom, dateTo, search]);

  const report = useMemo(
    () => computeFeeReportSummary(filteredRecords, filteredPayments),
    [filteredRecords, filteredPayments]
  );

  const pendingVerificationQueue = useMemo(
    () => payments.filter((p) => p.status === "pending_verification"),
    [payments]
  );

  async function handleCreatePlan(e: React.FormEvent) {
    e.preventDefault();
    setFeedback("");
    setErrorMsg("");
    try {
      const cls = classes.find((c) => c.id === planForm.classId);
      const created = await createFeePlan(tenantId, {
        name: planForm.name,
        category: planForm.category,
        classId: planForm.classId,
        className: cls ? cls.name : "All Classes",
        amount: Number(planForm.amount),
        frequency: planForm.frequency,
        dueDayOfMonth: Number(planForm.dueDayOfMonth),
        academicYear: planForm.academicYear,
        description: planForm.description,
        allowInstallments: planForm.allowInstallments,
        installmentCount: Number(planForm.installmentCount),
        status: "active",
      });
      setPlanForm({
        name: "",
        category: "monthly",
        classId: "",
        amount: "",
        frequency: "monthly",
        dueDayOfMonth: "10",
        academicYear: "2026-27",
        description: "",
        allowInstallments: false,
        installmentCount: "3",
      });
      setFeedback(`Fee plan "${created.name}" created.`);
      loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not create fee plan.");
    }
  }

  async function handleGenerateFees(plan: FeePlanDoc) {
    setFeedback("");
    setErrorMsg("");
    try {
      const period =
        plan.frequency === "monthly" ? genPeriod : plan.academicYear || genPeriod;
      const res = await generateFeeRecordsForPlan({
        tenantId,
        plan,
        feePeriod: period,
        students,
        classes,
        assignments,
        existingRecords: records,
      });
      setFeedback(
        `Generated ${res.createdCount} fee record(s) for "${plan.name}" (${period}). Skipped ${res.skippedCount} existing record(s).`
      );
      loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to generate fees.");
    }
  }

  async function handleAssignDiscount(e: React.FormEvent) {
    e.preventDefault();
    setFeedback("");
    const stu = students.find((s) => s.id === assignForm.studentId);
    const plan = plans.find((p) => p.id === assignForm.planId);
    if (!stu || !plan) return;
    await upsertStudentFeeAssignment({
      tenantId,
      studentId: stu.id,
      classId: stu.classId,
      plan,
      customAmount: assignForm.customAmount ? Number(assignForm.customAmount) : null,
      discountAmount: Number(assignForm.discountAmount || 0),
      discountReason: assignForm.discountReason,
    });
    setAssignModalOpen(false);
    setFeedback(`Updated fee assignment/discount for ${stu.name}.`);
    loadAll();
  }

  async function handleVerify(paymentId: string, action: "verify" | "reject") {
    setFeedback("");
    setErrorMsg("");
    try {
      await verifyOrRejectPayment({
        tenantId,
        paymentId,
        action,
        adminUid,
        adminName,
      });
      setFeedback(action === "verify" ? "Payment verified." : "Payment rejected.");
      loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Action failed.");
    }
  }

  async function handleReverse(e: React.FormEvent) {
    e.preventDefault();
    if (!reverseTarget) return;
    setFeedback("");
    setErrorMsg("");
    try {
      await reverseVerifiedPayment({
        tenantId,
        paymentId: reverseTarget.id,
        reason: reverseReason,
        adminUid,
        adminName,
      });
      setReverseTarget(null);
      setReverseReason("");
      setFeedback("Payment reversed and audit correction logged.");
      loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Reversal failed.");
    }
  }

  if (loading || !settings) {
    return (
      <div className="p-12 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading Fee Management...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Fee Management</h1>
          <p className="text-sm text-slate-600">
            Configure fee plans, generate monthly fees, verify payments, and track
            institution collections.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1">
          {[
            { id: "overview", label: "Reports & Verification" },
            { id: "plans", label: "Fee Plans & Generate" },
            { id: "students", label: "Student Fees" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as "overview" | "plans" | "students")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                tab === t.id
                  ? "bg-brand-primary text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: OVERVIEW, REPORTS & VERIFICATION */}
      {tab === "overview" && (
        <div className="space-y-6">
          {/* In-App Alerts */}
          {(pendingVerificationQueue.length > 0 || report.overdueStudents > 0) && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
              <div className="flex items-center gap-2 font-semibold">
                <Bell className="h-4 w-4 text-amber-700" />
                <span>
                  Reminders: {pendingVerificationQueue.length} payment(s) awaiting
                  verification • {report.overdueStudents} student(s) overdue •{" "}
                  {report.partiallyPaidStudents} partially paid
                </span>
              </div>
            </div>
          )}

          {/* Summary Cards */}
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">Expected Fees</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                ₹{report.totalExpected.toLocaleString("en-IN")}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="text-xs font-semibold text-brand-primary">
                Verified Collections
              </div>
              <div className="mt-1 text-2xl font-bold text-emerald-900">
                ₹{report.totalVerifiedCollected.toLocaleString("en-IN")}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">Total Pending</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                ₹{report.totalPending.toLocaleString("en-IN")}
              </div>
            </div>
            <div className="rounded-2xl border border-red-200 bg-red-50/50 p-4">
              <div className="text-xs font-semibold text-red-700">Total Overdue</div>
              <div className="mt-1 text-2xl font-bold text-red-900">
                ₹{report.totalOverdue.toLocaleString("en-IN")}
              </div>
            </div>
          </div>

          <div className="grid gap-3 grid-cols-3 text-center">
            <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
              <span className="text-slate-500">Fully Paid Students:</span>{" "}
              <strong className="text-brand-primary">{report.fullyPaidStudents}</strong>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
              <span className="text-slate-500">Partial Students:</span>{" "}
              <strong className="text-amber-700">{report.partiallyPaidStudents}</strong>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
              <span className="text-slate-500">Pending Verification:</span>{" "}
              <strong className="text-sky-700">{report.pendingVerificationPayments}</strong>
            </div>
          </div>

          {/* Filters */}
          <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="">All Classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Period (e.g. 2026-06)"
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Academic Year"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="all">All Categories</option>
              <option value="monthly">Monthly</option>
              <option value="admission">Admission</option>
              <option value="examination">Examination</option>
              <option value="annual">Annual</option>
              <option value="special">Special</option>
              <option value="custom">Custom</option>
            </select>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              title="Payment From"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              title="Payment To"
            />
          </div>

          {/* Pending Verification Queue */}
          {pendingVerificationQueue.length > 0 && (
            <div className="rounded-2xl border border-sky-200 bg-white shadow-sm overflow-hidden">
              <div className="p-4 border-b border-sky-100 bg-sky-50/50 font-bold text-sm text-slate-900">
                Payments Awaiting Admin Verification ({pendingVerificationQueue.length})
              </div>
              <div className="divide-y divide-slate-100">
                {pendingVerificationQueue.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">
                        {p.studentName} ({p.rollNumber}) — ₹{p.amount.toLocaleString("en-IN")}
                      </div>
                      <div className="text-slate-500">
                        {p.planName} ({p.feePeriod}) • Recorded by {p.recordedByName} on{" "}
                        {p.paymentDate} ({p.method}) • {p.receiptNumber}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleVerify(p.id, "verify")}
                        className="inline-flex items-center gap-1 rounded-lg bg-brand-primary px-3 py-1.5 font-semibold text-white hover:bg-brand-primary-hover cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" /> Verify
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVerify(p.id, "reject")}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Transaction History */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 font-bold text-sm text-slate-900">
              Payment Transaction History ({filteredPayments.length})
            </div>
            {filteredPayments.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No payment transactions match the selected filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Receipt</th>
                      <th className="px-4 py-3">Student</th>
                      <th className="px-4 py-3">Date &amp; Method</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPayments.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono font-semibold text-slate-800">
                          {p.receiptNumber}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{p.studentName}</div>
                          <div className="text-slate-500">
                            {p.planName} ({p.feePeriod})
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {p.paymentDate} • {p.method}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900">
                          ₹{p.amount.toLocaleString("en-IN")}
                        </td>
                        <td className="px-4 py-3">
                          <FeeStatusBadge status={p.status} />
                        </td>
                        <td className="px-4 py-3 text-right space-x-1.5">
                          <button
                            type="button"
                            onClick={() => setReceiptTarget({ payment: p })}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Receipt className="h-3 w-3" /> Receipt
                          </button>
                          {p.status === "verified" && (
                            <button
                              type="button"
                              onClick={() => setReverseTarget(p)}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                            >
                              <RotateCcw className="h-3 w-3" /> Reverse
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {corrections.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Audit Trail — Payment Reversals &amp; Corrections ({corrections.length})
              </h3>
              <div className="divide-y divide-slate-100 text-xs">
                {corrections.map((c) => (
                  <div key={c.id} className="py-2 flex justify-between gap-3">
                    <span>
                      <strong>{c.action}</strong> of ₹{c.originalAmount} — Reason:{" "}
                      <em>{c.reason}</em>
                    </span>
                    <span className="text-slate-500">{c.performedByName}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: FEE PLANS & GENERATION */}
      {tab === "plans" && (
        <div className="space-y-6">
          {/* Policy Settings */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
              <Settings className="h-4 w-4 text-brand-primary" />
              Institution Fee Policies
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.requireTeacherPaymentVerification}
                  onChange={async (e) => {
                    await updateFeeSettings(tenantId, {
                      requireTeacherPaymentVerification: e.target.checked,
                    });
                    loadAll();
                  }}
                />
                <span>Require Admin Verification for Teacher Payments</span>
              </label>

              <select
                value={settings.excessPaymentPolicy}
                onChange={async (e) => {
                  await updateFeeSettings(tenantId, {
                    excessPaymentPolicy: e.target.value as ExcessPaymentPolicy,
                  });
                  loadAll();
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              >
                <option value="reject">Excess Payment: Reject</option>
                <option value="cap_to_balance">Excess Payment: Cap to Balance</option>
              </select>
            </div>
          </div>

          {/* Create Plan Form */}
          <form
            onSubmit={handleCreatePlan}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
          >
            <div className="font-bold text-slate-900 text-sm">Create Fee Plan</div>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                placeholder="Plan Name (e.g. Monthly Tuition)"
                value={planForm.name}
                onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={planForm.category}
                onChange={(e) =>
                  setPlanForm({ ...planForm, category: e.target.value as FeeCategory })
                }
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="monthly">Monthly Fee</option>
                <option value="admission">Admission Fee</option>
                <option value="examination">Examination Fee</option>
                <option value="annual">Annual Fee</option>
                <option value="special">Special Fee</option>
                <option value="custom">Other Custom Fee</option>
              </select>
              <select
                value={planForm.classId}
                onChange={(e) => setPlanForm({ ...planForm, classId: e.target.value })}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">All Classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <input
                type="number"
                required
                min="0"
                step="0.01"
                placeholder="Amount (₹)"
                value={planForm.amount}
                onChange={(e) => setPlanForm({ ...planForm, amount: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={planForm.frequency}
                onChange={(e) =>
                  setPlanForm({ ...planForm, frequency: e.target.value as FeeFrequency })
                }
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="monthly">Monthly</option>
                <option value="one_time">One-Time</option>
                <option value="annual">Annual</option>
                <option value="custom">Custom</option>
              </select>
              <input
                type="number"
                min="1"
                max="28"
                placeholder="Due Day (1-28)"
                value={planForm.dueDayOfMonth}
                onChange={(e) =>
                  setPlanForm({ ...planForm, dueDayOfMonth: e.target.value })
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Academic Year (2026-27)"
                value={planForm.academicYear}
                onChange={(e) =>
                  setPlanForm({ ...planForm, academicYear: e.target.value })
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={planForm.allowInstallments}
                    onChange={(e) =>
                      setPlanForm({ ...planForm, allowInstallments: e.target.checked })
                    }
                  />
                  <span>Allow Installments</span>
                </label>
                {planForm.allowInstallments && (
                  <input
                    type="number"
                    min="2"
                    max="12"
                    value={planForm.installmentCount}
                    onChange={(e) =>
                      setPlanForm({ ...planForm, installmentCount: e.target.value })
                    }
                    className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                  />
                )}
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:bg-brand-primary-hover cursor-pointer"
              >
                <Plus className="h-4 w-4" /> Create Fee Plan
              </button>
            </div>
          </form>

          {/* Plans List & Monthly Generation */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold text-slate-900 text-sm">
                Configured Fee Plans ({plans.length})
              </h2>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500 font-semibold">Generate Month:</span>
                <input
                  type="month"
                  value={genPeriod}
                  onChange={(e) => setGenPeriod(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
            </div>

            {plans.length === 0 ? (
              <p className="text-xs text-slate-500">No fee plans created yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl">
                {plans.map((plan) => (
                  <div
                    key={plan.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900 text-sm">
                        {plan.name} — ₹{plan.amount.toLocaleString("en-IN")}
                      </div>
                      <div className="text-slate-500">
                        {plan.category} • {plan.className} • {plan.frequency} •{" "}
                        {plan.allowInstallments
                          ? `${plan.installmentCount} installments`
                          : "Single payment"}{" "}
                        • {plan.academicYear}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateFeePlan(plan.id, {
                            status: plan.status === "active" ? "inactive" : "active",
                          }).then(loadAll)
                        }
                        className={`rounded-lg px-2.5 py-1.5 font-semibold cursor-pointer ${
                          plan.status === "active"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {plan.status}
                      </button>
                      {plan.status === "active" && (
                        <button
                          type="button"
                          onClick={() => handleGenerateFees(plan)}
                          className="rounded-lg bg-brand-primary px-3 py-1.5 font-semibold text-white hover:bg-brand-primary-hover cursor-pointer"
                        >
                          Generate Fees
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: STUDENT FEES & DISCOUNTS */}
      {tab === "students" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student name or roll number..."
                className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="partially_paid">Partial</option>
              <option value="overdue">Overdue</option>
              <option value="pending_verification">Pending Verification</option>
              <option value="paid">Paid</option>
            </select>
            <button
              type="button"
              onClick={() => setAssignModalOpen(true)}
              className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            >
              Assign Custom Fee / Discount
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            {filteredRecords.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No student fee records yet. Go to &ldquo;Fee Plans &amp; Generate&rdquo; to
                generate fees.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Student</th>
                      <th className="px-4 py-3">Fee / Period</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3 text-right">Paid</th>
                      <th className="px-4 py-3 text-right">Balance</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRecords.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">
                            {rec.studentName} ({rec.rollNumber})
                          </div>
                          <div className="text-slate-500">
                            {rec.className} • {rec.guardianName || "—"}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-800">{rec.planName}</div>
                          <div className="text-slate-500">
                            {rec.feePeriod} • Due {rec.dueDate}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-medium">
                          ₹{rec.totalPayable.toLocaleString("en-IN")}
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-brand-primary">
                          ₹{rec.paidAmount.toLocaleString("en-IN")}
                        </td>
                        <td className="px-4 py-3 text-right font-bold">
                          ₹{rec.balanceAmount.toLocaleString("en-IN")}
                        </td>
                        <td className="px-4 py-3">
                          <FeeStatusBadge status={rec.status} />
                        </td>
                        <td className="px-4 py-3 text-right space-x-1.5">
                          {rec.balanceAmount > 0 && (
                            <>
                              <button
                                type="button"
                                onClick={() => setPayTarget(rec)}
                                className="inline-flex items-center gap-1 rounded-lg bg-brand-primary px-2.5 py-1 font-semibold text-white hover:bg-brand-primary-hover cursor-pointer"
                              >
                                <Wallet className="h-3 w-3" /> Pay
                              </button>
                              <button
                                type="button"
                                onClick={() => setWaTarget(rec)}
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                              >
                                <MessageCircle className="h-3 w-3" />
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Assign Custom Fee / Discount Modal */}
      {assignModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-900">
                Assign Custom Fee / Approved Discount
              </h2>
              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAssignDiscount} className="space-y-3">
              <select
                required
                value={assignForm.studentId}
                onChange={(e) =>
                  setAssignForm({ ...assignForm, studentId: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.rollNumber})
                  </option>
                ))}
              </select>
              <select
                required
                value={assignForm.planId}
                onChange={(e) =>
                  setAssignForm({ ...assignForm, planId: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (₹{p.amount})
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                placeholder="Custom Base Amount (optional)"
                value={assignForm.customAmount}
                onChange={(e) =>
                  setAssignForm({ ...assignForm, customAmount: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min="0"
                placeholder="Discount Amount (₹)"
                value={assignForm.discountAmount}
                onChange={(e) =>
                  setAssignForm({ ...assignForm, discountAmount: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Reason for discount/override"
                value={assignForm.discountReason}
                onChange={(e) =>
                  setAssignForm({ ...assignForm, discountReason: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssignModalOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white"
                >
                  Save Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reversal Reason Modal */}
      {reverseTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
            <h2 className="font-bold text-slate-900">
              Reverse Verified Payment ({reverseTarget.receiptNumber})
            </h2>
            <p className="text-xs text-slate-600">
              This preserves the original transaction and records an audit correction for ₹
              {reverseTarget.amount}.
            </p>
            <form onSubmit={handleReverse} className="space-y-3">
              <textarea
                required
                minLength={3}
                rows={3}
                placeholder="Enter mandatory reason for reversal..."
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReverseTarget(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white"
                >
                  Confirm Reversal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {payTarget && (
        <RecordPaymentModal
          record={payTarget}
          tenantId={tenantId}
          userId={adminUid}
          userName={adminName}
          userRole="institution_admin"
          onClose={() => setPayTarget(null)}
          onSuccess={(payment) => {
            setPayTarget(null);
            setFeedback(`Recorded payment ₹${payment.amount} (${payment.receiptNumber}).`);
            setReceiptTarget({ payment });
            loadAll();
          }}
        />
      )}

      {waTarget && (
        <WhatsAppReminderModal
          record={waTarget}
          institutionName={tenantName}
          onClose={() => setWaTarget(null)}
        />
      )}

      {receiptTarget && (
        <PaymentReceiptModal
          payment={receiptTarget.payment}
          institutionName={tenantName}
          outstandingBalance={receiptTarget.balance}
          onClose={() => setReceiptTarget(null)}
        />
      )}
    </div>
  );
}
