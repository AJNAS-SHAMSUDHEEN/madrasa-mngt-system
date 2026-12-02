"use client";

import { useEffect, useState } from "react";
import { Loader2, Receipt, Wallet } from "lucide-react";
import {
  FeePaymentDoc,
  FeeRecordDoc,
  fetchMyStudentFees,
} from "@/lib/fee-service";
import { fetchParentChildrenPortal, UserRole } from "@/lib/firestore-service";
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
  const [records, setRecords] = useState<FeeRecordDoc[]>([]);
  const [payments, setPayments] = useState<FeePaymentDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [receiptTarget, setReceiptTarget] = useState<FeePaymentDoc | null>(null);

  useEffect(() => {
    async function load() {
      try {
        if (role === "parent") {
          const children = await fetchParentChildrenPortal(tenantId, uid, role);
          const allRecs: FeeRecordDoc[] = [];
          const allPays: FeePaymentDoc[] = [];
          for (const child of children) {
            const res = await fetchMyStudentFees(tenantId, child.profile.id);
            allRecs.push(...res.records);
            allPays.push(...res.payments);
          }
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

  if (loading) {
    return (
      <div className="p-12 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading fee records...
      </div>
    );
  }

  const totalPayable = records.reduce(
    (s, r) => s + (r.status === "waived" ? 0 : r.totalPayable),
    0
  );
  const totalPaid = records.reduce((s, r) => s + r.paidAmount, 0);
  const totalBalance = records.reduce((s, r) => s + r.balanceAmount, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Fee Records</h1>
        <p className="text-sm text-slate-600">
          View fee schedules, installments, and payment receipts.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Total Fee</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            ₹{totalPayable.toLocaleString("en-IN")}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="text-xs font-semibold text-emerald-700">Total Paid</div>
          <div className="mt-1 text-2xl font-bold text-emerald-900">
            ₹{totalPaid.toLocaleString("en-IN")}
          </div>
        </div>
        <div className="rounded-2xl border border-red-200 bg-red-50/40 p-4">
          <div className="text-xs font-semibold text-red-700">Outstanding Balance</div>
          <div className="mt-1 text-2xl font-bold text-red-900">
            ₹{totalBalance.toLocaleString("en-IN")}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {records.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            <Wallet className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            No fee records have been generated yet.
          </div>
        ) : (
          records.map((rec) => (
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

      {payments.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 font-bold text-slate-900 text-sm">
            Payment History &amp; Receipts
          </div>
          <div className="divide-y divide-slate-100">
            {payments.map((p) => (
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
