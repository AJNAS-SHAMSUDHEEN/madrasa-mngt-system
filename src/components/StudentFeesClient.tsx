"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Receipt, Users, Wallet } from "lucide-react";
import {
  FeePaymentDoc,
  FeeRecordDoc,
  fetchMyStudentFees,
} from "@/lib/fee-service";
import {
  ChildPortalData,
  fetchParentChildrenPortal,
  UserRole,
} from "@/lib/firestore-service";
import { computeFamilySummary } from "@/lib/parent-summary";
import FeeStatusBadge from "@/components/FeeStatusBadge";
import PaymentReceiptModal from "@/components/PaymentReceiptModal";

interface StudentFeesClientProps {
  tenantId: string;
  tenantName: string;
  uid: string;
  role: UserRole;
}

export default function StudentFeesClient({
  tenantId,
  tenantName,
  uid,
  role,
}: StudentFeesClientProps) {
  const [children, setChildren] = useState<ChildPortalData[]>([]);
  const [records, setRecords] = useState<FeeRecordDoc[]>([]);
  const [payments, setPayments] = useState<FeePaymentDoc[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [receiptTarget, setReceiptTarget] = useState<FeePaymentDoc | null>(null);

  useEffect(() => {
    async function load() {
      try {
        if (role === "parent") {
          const kids = await fetchParentChildrenPortal(tenantId, uid, role);
          setChildren(kids);
          const allRecs: FeeRecordDoc[] = [];
          const allPays: FeePaymentDoc[] = [];
          await Promise.all(
            kids.map(async (child) => {
              const res = await fetchMyStudentFees(tenantId, child.profile.id);
              allRecs.push(...res.records);
              allPays.push(...res.payments);
            })
          );
          setRecords(allRecs.sort((a, b) => b.feePeriod.localeCompare(a.feePeriod)));
          setPayments(allPays.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
        } else {
          const res = await fetchMyStudentFees(tenantId, uid);
          setRecords(res.records);
          setPayments(res.payments);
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
        feeRecords: records.filter((r) => r.studentId === c.profile.id),
      }))
    );
  }, [children, records]);

  const visibleRecords = useMemo(
    () =>
      selectedChildId === "all"
        ? records
        : records.filter((r) => r.studentId === selectedChildId),
    [records, selectedChildId]
  );

  const visiblePayments = useMemo(
    () =>
      selectedChildId === "all"
        ? payments
        : payments.filter((p) => p.studentId === selectedChildId),
    [payments, selectedChildId]
  );

  if (loading) {
    return (
      <div className="p-12 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading fee records...
      </div>
    );
  }

  const totalPayable = visibleRecords.reduce(
    (s, r) => s + (r.status === "waived" ? 0 : r.totalPayable),
    0
  );
  const totalPaid = visibleRecords.reduce((s, r) => s + r.paidAmount, 0);
  const totalBalance = visibleRecords.reduce((s, r) => s + r.balanceAmount, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Fee Records</h1>
        <p className="text-sm text-slate-600">
          {children.length > 1
            ? "Combined fee totals across all siblings, plus per-child schedules and receipts."
            : "View fee schedules, installments, and payment receipts."}
        </p>
      </div>

      {/* Child Switcher for Multi-Child Parents */}
      {children.length > 1 && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900 mr-1">
            <Users className="h-4 w-4" />
            Filter Child:
          </span>
          <button
            type="button"
            onClick={() => setSelectedChildId("all")}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
              selectedChildId === "all"
                ? "bg-brand-primary text-white shadow-sm"
                : "bg-white border border-emerald-200 text-slate-700 hover:bg-emerald-100/60"
            }`}
          >
            All Children ({children.length})
          </button>
          {children.map((c) => (
            <button
              key={c.profile.id}
              type="button"
              onClick={() => setSelectedChildId(c.profile.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                selectedChildId === c.profile.id
                  ? "bg-brand-primary text-white shadow-sm"
                  : "bg-white border border-emerald-200 text-slate-700 hover:bg-emerald-100/60"
              }`}
            >
              {c.profile.name} ({c.profile.rollNumber})
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">
            {selectedChildId === "all" && children.length > 1
              ? "Combined Total Fee"
              : "Total Fee"}
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            ₹{totalPayable.toLocaleString("en-IN")}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="text-xs font-semibold text-brand-primary">
            {selectedChildId === "all" && children.length > 1
              ? "Combined Paid"
              : "Total Paid"}
          </div>
          <div className="mt-1 text-2xl font-bold text-emerald-900">
            ₹{totalPaid.toLocaleString("en-IN")}
          </div>
        </div>
        <div className="rounded-2xl border border-red-200 bg-red-50/40 p-4">
          <div className="text-xs font-semibold text-red-700">
            {selectedChildId === "all" && children.length > 1
              ? "Combined Balance"
              : "Outstanding Balance"}
          </div>
          <div className="mt-1 text-2xl font-bold text-red-900">
            ₹{totalBalance.toLocaleString("en-IN")}
          </div>
        </div>
      </div>

      {/* Sibling Fee Breakdown */}
      {selectedChildId === "all" && children.length > 1 && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 font-bold text-slate-900 text-sm">
            Per-Child Fee Summary
          </div>
          <div className="divide-y divide-slate-100">
            {familySummary.children.map((c) => (
              <div
                key={c.studentId}
                className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-bold text-slate-900">
                    {c.studentName} ({c.rollNumber})
                  </div>
                  <div className="text-slate-500">{c.className}</div>
                </div>
                <div className="flex items-center gap-4">
                  <span>Fee: ₹{c.totalFee.toLocaleString("en-IN")}</span>
                  <span className="text-brand-primary font-semibold">
                    Paid: ₹{c.totalPaid.toLocaleString("en-IN")}
                  </span>
                  <span
                    className={`font-bold ${
                      c.totalBalance > 0 ? "text-red-700" : "text-slate-900"
                    }`}
                  >
                    Balance: ₹{c.totalBalance.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-4">
        {visibleRecords.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            <Wallet className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            No fee records have been generated yet.
          </div>
        ) : (
          visibleRecords.map((rec) => (
            <div
              key={rec.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-slate-900">
                    {rec.studentName} — {rec.planName} ({rec.feePeriod})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Due Date: {rec.dueDate} • Total: ₹{rec.totalPayable} • Paid: ₹
                    {rec.paidAmount} • Balance: ₹{rec.balanceAmount}
                  </p>
                </div>
                <FeeStatusBadge status={rec.status} />
              </div>

              {rec.installments.length > 1 && (
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 divide-y divide-slate-100">
                  {rec.installments.map((inst) => (
                    <div
                      key={inst.index}
                      className="flex items-center justify-between px-3.5 py-2 text-xs"
                    >
                      <span>
                        <strong>{inst.label}</strong> (Due {inst.dueDate})
                      </span>
                      <div className="flex items-center gap-2">
                        <span>
                          ₹{inst.paidAmount} / ₹{inst.amount}
                        </span>
                        <FeeStatusBadge status={inst.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {visiblePayments.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 font-bold text-slate-900 text-sm">
            Payment History &amp; Receipts
          </div>
          <div className="divide-y divide-slate-100">
            {visiblePayments.map((p) => (
              <div
                key={p.id}
                className="p-4 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-900">
                    {p.studentName} — ₹{p.amount.toLocaleString("en-IN")} ({p.planName}{" "}
                    {p.feePeriod})
                  </div>
                  <div className="text-slate-500">
                    {p.paymentDate} • {p.receiptNumber} • {p.method}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <FeeStatusBadge status={p.status} />
                  <button
                    type="button"
                    onClick={() => setReceiptTarget(p)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Receipt className="h-3.5 w-3.5" /> Receipt
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {receiptTarget && (
        <PaymentReceiptModal
          payment={receiptTarget}
          institutionName={tenantName}
          onClose={() => setReceiptTarget(null)}
        />
      )}
    </div>
  );
}
