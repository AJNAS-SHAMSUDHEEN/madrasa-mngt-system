"use client";

import { useState } from "react";
import { Loader2, Wallet, X } from "lucide-react";
import { FeePaymentDoc, FeeRecordDoc, recordFeePayment } from "@/lib/fee-service";
import { PaymentMethod } from "@/lib/fee-logic";

interface RecordPaymentModalProps {
  record: FeeRecordDoc;
  tenantId: string;
  userId: string;
  userName: string;
  userRole: "institution_admin" | "teacher";
  onSuccess: (payment: FeePaymentDoc) => void;
  onClose: () => void;
}

export default function RecordPaymentModal({
  record,
  tenantId,
  userId,
  userName,
  userRole,
  onSuccess,
  onClose,
}: RecordPaymentModalProps) {
  const nextPendingInstallment = record.installments.find((i) => i.status !== "paid");
  const defaultAmount = nextPendingInstallment
    ? Math.max(0, nextPendingInstallment.amount - nextPendingInstallment.paidAmount)
    : record.balanceAmount;

  const [amount, setAmount] = useState(String(defaultAmount || record.balanceAmount));
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [installmentIndex, setInstallmentIndex] = useState<number | null>(
    nextPendingInstallment ? nextPendingInstallment.index : null
  );
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const payment = await recordFeePayment({
        tenantId,
        feeRecordId: record.id,
        amount: Number(amount),
        paymentDate,
        method,
        referenceNumber,
        installmentIndex,
        remarks,
        recordedBy: userId,
        recordedByName: userName,
        recordedByRole: userRole,
      });
      onSuccess(payment);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record payment.");
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Wallet className="h-5 w-5 text-brand-primary" />
            Record Fee Payment
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
          <div className="font-bold text-slate-900">
            {record.studentName} ({record.rollNumber})
          </div>
          <div className="text-slate-600">
            {record.planName} • {record.feePeriod}
          </div>
          <div className="flex items-center justify-between pt-1 border-t border-slate-200 mt-1">
            <span>Total: ₹{record.totalPayable.toLocaleString("en-IN")}</span>
            <span className="font-bold text-red-700">
              Balance: ₹{record.balanceAmount.toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {record.installments.length > 1 && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Installment
              </label>
              <select
                value={installmentIndex ?? ""}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : null;
                  setInstallmentIndex(val);
                  if (val) {
                    const inst = record.installments.find((i) => i.index === val);
                    if (inst) {
                      setAmount(String(Math.max(0, inst.amount - inst.paidAmount)));
                    }
                  } else {
                    setAmount(String(record.balanceAmount));
                  }
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Full Remaining Balance (₹{record.balanceAmount})</option>
                {record.installments.map((inst) => (
                  <option key={inst.index} value={inst.index}>
                    {inst.label} — ₹{inst.amount} ({inst.status})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid gap-3 grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount Received (₹) *
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Date *
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Method *
              </label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Reference No.
              </label>
              <input
                type="text"
                placeholder="UPI / Txn ID"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Remarks
            </label>
            <input
              type="text"
              placeholder="Optional note..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Payment
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
