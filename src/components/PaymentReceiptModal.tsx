"use client";

import { Printer, X, CheckCircle2 } from "lucide-react";
import { FeePaymentDoc } from "@/lib/fee-service";
import FeeStatusBadge from "@/components/FeeStatusBadge";

interface PaymentReceiptModalProps {
  payment: FeePaymentDoc;
  institutionName: string;
  outstandingBalance?: number;
  onClose: () => void;
}

const METHOD_LABELS: Record<string, string> = {
  cash: "Cash",
  upi: "UPI",
  bank_transfer: "Bank Transfer",
  other: "Other",
};

export default function PaymentReceiptModal({
  payment,
  institutionName,
  outstandingBalance,
  onClose,
}: PaymentReceiptModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:bg-white print:p-0">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl border border-slate-200 print:shadow-none print:border-0">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 print:hidden">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            Payment Receipt
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" /> Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">{institutionName}</h2>
              <p className="text-xs text-slate-500">Official Fee Payment Receipt</p>
            </div>
            <div className="text-right">
              <div className="font-mono text-xs font-bold text-slate-800">
                {payment.receiptNumber}
              </div>
              <div className="mt-1">
                <FeeStatusBadge status={payment.status} />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-slate-500">Student Name</span>
              <p className="font-semibold text-slate-900 mt-0.5">{payment.studentName}</p>
            </div>
            <div>
              <span className="text-slate-500">Student ID / Roll No</span>
              <p className="font-mono font-semibold text-slate-900 mt-0.5">
                {payment.rollNumber}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Class</span>
              <p className="font-semibold text-slate-900 mt-0.5">
                {payment.className || "—"}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Payment Date</span>
              <p className="font-mono font-semibold text-slate-900 mt-0.5">
                {payment.paymentDate}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Fee Plan / Period</span>
              <p className="font-semibold text-slate-900 mt-0.5">
                {payment.planName} ({payment.feePeriod})
              </p>
            </div>
            <div>
              <span className="text-slate-500">Installment</span>
              <p className="font-semibold text-slate-900 mt-0.5">
                {payment.installmentIndex ? `Installment ${payment.installmentIndex}` : "General / Full"}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Payment Method</span>
              <p className="font-semibold text-slate-900 mt-0.5">
                {METHOD_LABELS[payment.method] || payment.method}
                {payment.referenceNumber ? ` (${payment.referenceNumber})` : ""}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Recorded By</span>
              <p className="font-semibold text-slate-900 mt-0.5">
                {payment.recordedByName}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-emerald-800">Amount Received</div>
              {outstandingBalance !== undefined && (
                <div className="text-[11px] text-slate-600 mt-0.5">
                  Remaining Balance: ₹{outstandingBalance.toLocaleString("en-IN")}
                </div>
              )}
            </div>
            <div className="text-2xl font-extrabold text-emerald-900">
              ₹{payment.amount.toLocaleString("en-IN")}
            </div>
          </div>

          {payment.remarks && (
            <p className="text-xs text-slate-600">
              <strong>Remarks:</strong> {payment.remarks}
            </p>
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
      </div>
    </div>
  );
}
