"use client";

import type { FeeRecordStatus, PaymentStatus } from "@/lib/fee-logic";

const STYLES: Record<string, string> = {
  paid: "bg-emerald-100 text-emerald-800 border-emerald-200",
  verified: "bg-emerald-100 text-emerald-800 border-emerald-200",
  partially_paid: "bg-amber-100 text-amber-800 border-amber-200",
  partial: "bg-amber-100 text-amber-800 border-amber-200",
  pending: "bg-slate-100 text-slate-700 border-slate-200",
  overdue: "bg-red-100 text-red-800 border-red-200",
  pending_verification: "bg-sky-100 text-sky-800 border-sky-200",
  waived: "bg-violet-100 text-violet-800 border-violet-200",
  rejected: "bg-red-100 text-red-800 border-red-200",
  reversed: "bg-slate-200 text-slate-700 border-slate-300",
};

const LABELS: Record<string, string> = {
  paid: "Paid",
  verified: "Verified",
  partially_paid: "Partial",
  partial: "Partial",
  pending: "Pending",
  overdue: "Overdue",
  pending_verification: "Pending Verification",
  waived: "Waived",
  rejected: "Rejected",
  reversed: "Reversed",
};

export default function FeeStatusBadge({
  status,
}: {
  status: FeeRecordStatus | PaymentStatus | "partial";
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
        STYLES[status] || "bg-slate-100 text-slate-700 border-slate-200"
      }`}
    >
      {LABELS[status] || status}
    </span>
  );
}
