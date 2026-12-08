"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Loader2,
  MessageCircle,
  Receipt,
  Search,
  Wallet,
  X,
} from "lucide-react";
import { ClassDoc, fetchClasses } from "@/lib/firestore-service";
import {
  FeePaymentDoc,
  FeeRecordDoc,
  fetchFeePaymentsForTeacher,
  fetchFeeRecordsForTeacher,
} from "@/lib/fee-service";
import { computeFeeReportSummary } from "@/lib/fee-logic";
import FeeStatusBadge from "@/components/FeeStatusBadge";
import RecordPaymentModal from "@/components/RecordPaymentModal";
import WhatsAppReminderModal from "@/components/WhatsAppReminderModal";
import PaymentReceiptModal from "@/components/PaymentReceiptModal";

interface TeacherFeesClientProps {
  tenantId: string;
  tenantName: string;
  userId: string;
  userName: string;
}

export default function TeacherFeesClient({
  tenantId,
  tenantName,
  userId,
  userName,
}: TeacherFeesClientProps) {
  const [assignedClasses, setAssignedClasses] = useState<ClassDoc[]>([]);
  const [records, setRecords] = useState<FeeRecordDoc[]>([]);
  const [payments, setPayments] = useState<FeePaymentDoc[]>([]);
  const [loading, setLoading] = useState(true);

  const [classFilter, setClassFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [payTarget, setPayTarget] = useState<FeeRecordDoc | null>(null);
  const [waTarget, setWaTarget] = useState<FeeRecordDoc | null>(null);
  const [detailTarget, setDetailTarget] = useState<FeeRecordDoc | null>(null);
  const [receiptTarget, setReceiptTarget] = useState<{
    payment: FeePaymentDoc;
    balance?: number;
  } | null>(null);
  const [feedback, setFeedback] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const allClasses = await fetchClasses(tenantId);
      const mine = allClasses.filter((c) => c.teacherId === userId);
      setAssignedClasses(mine);
      const classIds = mine.map((c) => c.id);

      const [recs, pays] = await Promise.all([
        fetchFeeRecordsForTeacher(tenantId, classIds),
        fetchFeePaymentsForTeacher(tenantId, classIds),
      ]);
      setRecords(recs);
      setPayments(pays);
    } finally {
      setLoading(false);
    }
  }, [tenantId, userId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (classFilter && r.classId !== classFilter) return false;
      if (statusFilter === "pending_only") {
        if (r.balanceAmount <= 0) return false;
      } else if (statusFilter !== "all" && r.status !== statusFilter) {
        return false;
      }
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
  }, [records, classFilter, statusFilter, search]);

  const summary = useMemo(
    () => computeFeeReportSummary(records, payments),
    [records, payments]
  );

  const uniqueStudentsCount = useMemo(
    () => new Set(records.map((r) => r.studentId)).size,
    [records]
  );

  if (loading) {
    return (
      <div className="p-12 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading assigned class fees...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Class Fee Overview</h1>
        <p className="text-sm text-slate-600">
          View fee status, record received payments, and send WhatsApp reminders for your
          assigned classes.
        </p>
      </div>

      {assignedClasses.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-2">
          <AlertCircle className="h-8 w-8 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">
            No classes are currently assigned to your teacher account.
          </p>
          <p className="text-xs text-slate-500">
            Ask your Madrasa Administrator to assign you to a class to view student fees.
          </p>
        </div>
      ) : (
        <>
          {feedback && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
              {feedback}
            </div>
          )}

          {/* Summary Cards */}
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-[11px] font-semibold text-slate-500">Students</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {uniqueStudentsCount}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="text-[11px] font-semibold text-brand-primary">Fully Paid</div>
              <div className="mt-1 text-2xl font-bold text-emerald-900">
                {summary.fullyPaidStudents}
              </div>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
              <div className="text-[11px] font-semibold text-amber-700">Partial</div>
              <div className="mt-1 text-2xl font-bold text-amber-900">
                {summary.partiallyPaidStudents}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-[11px] font-semibold text-slate-500">Pending</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {summary.pendingStudents}
              </div>
            </div>
            <div className="rounded-2xl border border-red-200 bg-red-50/50 p-4">
              <div className="text-[11px] font-semibold text-red-700">Overdue</div>
              <div className="mt-1 text-2xl font-bold text-red-900">
                {summary.overdueStudents}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-[11px] font-semibold text-slate-500">Pending Amount</div>
              <div className="mt-1 text-xl font-bold text-red-700">
                ₹{summary.totalPending.toLocaleString("en-IN")}
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="grid gap-3 sm:grid-cols-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="sm:col-span-2 relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student name or roll number..."
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All Assigned Classes</option>
              {assignedClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="all">All Statuses</option>
              <option value="pending_only">All With Balance</option>
              <option value="pending">Pending</option>
              <option value="partially_paid">Partial</option>
              <option value="overdue">Overdue</option>
              <option value="pending_verification">Pending Verification</option>
              <option value="paid">Paid</option>
            </select>
          </div>

          {/* Class-wise Fee List */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            {filteredRecords.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No fee records found for the selected filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Student</th>
                      <th className="px-4 py-3">Fee / Period</th>
                      <th className="px-4 py-3 text-right">Fee</th>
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
                          <button
                            type="button"
                            onClick={() => setDetailTarget(rec)}
                            className="text-left hover:underline cursor-pointer"
                          >
                            <div className="font-semibold text-slate-900">
                              {rec.studentName}
                            </div>
                            <div className="text-xs text-slate-500">
                              {rec.rollNumber} • {rec.className}
                            </div>
                          </button>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          <div className="font-medium">{rec.planName}</div>
                          <div className="text-slate-500">
                            {rec.feePeriod} • Due {rec.dueDate}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-slate-800">
                          ₹{rec.totalPayable.toLocaleString("en-IN")}
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-brand-primary">
                          ₹{rec.paidAmount.toLocaleString("en-IN")}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900">
                          ₹{rec.balanceAmount.toLocaleString("en-IN")}
                        </td>
                        <td className="px-4 py-3">
                          <FeeStatusBadge status={rec.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {rec.balanceAmount > 0 && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setPayTarget(rec)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-brand-primary px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-primary-hover cursor-pointer"
                                >
                                  <Wallet className="h-3.5 w-3.5" />
                                  Pay
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setWaTarget(rec)}
                                  title="Send WhatsApp Reminder"
                                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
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

      {/* Record Payment Modal */}
      {payTarget && (
        <RecordPaymentModal
          record={payTarget}
          tenantId={tenantId}
          userId={userId}
          userName={userName}
          userRole="teacher"
          onClose={() => setPayTarget(null)}
          onSuccess={(payment) => {
            setPayTarget(null);
            setFeedback(
              payment.status === "pending_verification"
                ? `Payment ₹${payment.amount} recorded (${payment.receiptNumber}) — awaiting admin verification.`
                : `Payment ₹${payment.amount} recorded (${payment.receiptNumber}).`
            );
            setReceiptTarget({ payment });
            loadData();
          }}
        />
      )}

      {/* WhatsApp Reminder Modal */}
      {waTarget && (
        <WhatsAppReminderModal
          record={waTarget}
          institutionName={tenantName}
          onClose={() => setWaTarget(null)}
        />
      )}

      {/* Student Fee Detail & Installments Modal */}
      {detailTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {detailTarget.studentName} ({detailTarget.rollNumber})
                </h2>
                <p className="text-xs text-slate-500">
                  {detailTarget.planName} • {detailTarget.feePeriod}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Installments
              </h3>
              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                {detailTarget.installments.map((inst) => (
                  <div
                    key={inst.index}
                    className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">{inst.label}</span>
                      <span className="text-slate-500 ml-2">Due {inst.dueDate}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-slate-800">
                        ₹{inst.paidAmount} / ₹{inst.amount}
                      </span>
                      <FeeStatusBadge status={inst.status} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Recorded Payments
              </h3>
              {payments.filter((p) => p.feeRecordId === detailTarget.id).length === 0 ? (
                <p className="text-xs text-slate-500">No payments recorded yet.</p>
              ) : (
                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                  {payments
                    .filter((p) => p.feeRecordId === detailTarget.id)
                    .map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">
                            ₹{p.amount} • {p.paymentDate} ({p.method})
                          </div>
                          <div className="text-slate-500 font-mono">{p.receiptNumber}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <FeeStatusBadge status={p.status} />
                          <button
                            type="button"
                            onClick={() =>
                              setReceiptTarget({
                                payment: p,
                                balance: detailTarget.balanceAmount,
                              })
                            }
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                            title="View Receipt"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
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
