export type FeeCategory =
  | "monthly"
  | "admission"
  | "examination"
  | "annual"
  | "special"
  | "custom";

export type FeeFrequency = "monthly" | "one_time" | "annual" | "custom";

export type FeeRecordStatus =
  | "paid"
  | "partially_paid"
  | "pending"
  | "overdue"
  | "pending_verification"
  | "waived";

export type PaymentMethod = "cash" | "upi" | "bank_transfer" | "other";

export type PaymentStatus =
  | "verified"
  | "pending_verification"
  | "rejected"
  | "reversed";

export type ExcessPaymentPolicy = "reject" | "cap_to_balance";

export interface FeeInstallment {
  index: number;
  label: string;
  amount: number;
  paidAmount: number;
  dueDate: string;
  status: "paid" | "partial" | "pending";
}

export interface FeeRecordLike {
  id: string;
  tenantId: string;
  studentId: string;
  classId: string;
  planId: string;
  category: FeeCategory;
  academicYear: string;
  feePeriod: string;
  dueDate: string;
  totalPayable: number;
  paidAmount: number;
  pendingVerificationAmount: number;
  balanceAmount: number;
  status: FeeRecordStatus;
  installments: FeeInstallment[];
}

export interface FeePaymentLike {
  id: string;
  tenantId: string;
  feeRecordId: string;
  studentId: string;
  classId: string;
  amount: number;
  paymentDate: string;
  status: PaymentStatus;
}

export function roundCurrency(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function buildFeeRecordId(params: {
  tenantId: string;
  studentId: string;
  planId: string;
  feePeriod: string;
}): string {
  const cleanPeriod = params.feePeriod.trim().replace(/[^a-zA-Z0-9_-]/g, "_");
  return `${params.tenantId}_${params.studentId}_${params.planId}_${cleanPeriod}`;
}

export function formatReceiptNumber(prefix: string, sequence: number): string {
  const cleanPrefix = (prefix || "RCPT").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
  return `${cleanPrefix}-${String(sequence).padStart(5, "0")}`;
}

export function computeEffectiveFeeAmount(params: {
  planAmount: number;
  customAmount?: number | null;
  discountAmount?: number;
}): number {
  const base =
    params.customAmount !== null &&
    params.customAmount !== undefined &&
    params.customAmount >= 0
      ? Number(params.customAmount)
      : Number(params.planAmount);
  const discount = Math.max(0, Number(params.discountAmount || 0));
  return Math.max(0, roundCurrency(base - discount));
}

export function buildInstallments(params: {
  totalPayable: number;
  installmentCount: number;
  baseDueDate: string;
}): FeeInstallment[] {
  const count = Math.max(1, Math.min(12, Math.floor(params.installmentCount || 1)));
  const total = Math.max(0, roundCurrency(params.totalPayable));
  if (count === 1) {
    return [
      {
        index: 1,
        label: "Full Payment",
        amount: total,
        paidAmount: 0,
        dueDate: params.baseDueDate,
        status: total === 0 ? "paid" : "pending",
      },
    ];
  }

  const baseShare = Math.floor((total * 100) / count) / 100;
  let allocated = 0;
  const result: FeeInstallment[] = [];

  for (let i = 1; i <= count; i++) {
    const share =
      i === count
        ? roundCurrency(total - allocated)
        : roundCurrency(baseShare);
    allocated = roundCurrency(allocated + share);

    const due = addDaysToIsoDate(params.baseDueDate, (i - 1) * 10);
    result.push({
      index: i,
      label: `Installment ${i}`,
      amount: share,
      paidAmount: 0,
      dueDate: due,
      status: share === 0 ? "paid" : "pending",
    });
  }

  return result;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function allocateInstallmentPayments(
  installments: FeeInstallment[],
  totalVerifiedPaid: number
): FeeInstallment[] {
  let remaining = Math.max(0, roundCurrency(totalVerifiedPaid));
  return installments.map((inst) => {
    const applied = Math.min(inst.amount, remaining);
    remaining = roundCurrency(remaining - applied);
    const status: FeeInstallment["status"] =
      applied >= inst.amount
        ? "paid"
        : applied > 0
        ? "partial"
        : "pending";
    return {
      ...inst,
      paidAmount: roundCurrency(applied),
      status,
    };
  });
}

export function computeFeeRecordStatus(params: {
  totalPayable: number;
  paidAmount: number;
  pendingVerificationAmount: number;
  dueDate: string;
  todayIso: string;
  isWaived?: boolean;
}): {
  balanceAmount: number;
  status: FeeRecordStatus;
} {
  if (params.isWaived) {
    return { balanceAmount: 0, status: "waived" };
  }
  const total = Math.max(0, roundCurrency(params.totalPayable));
  const paid = Math.max(0, roundCurrency(params.paidAmount));
  const pendingVer = Math.max(0, roundCurrency(params.pendingVerificationAmount));
  const balance = Math.max(0, roundCurrency(total - paid));

  if (balance === 0) {
    return { balanceAmount: 0, status: "paid" };
  }
  if (pendingVer > 0 && paid === 0) {
    return { balanceAmount: balance, status: "pending_verification" };
  }
  if (paid > 0) {
    return { balanceAmount: balance, status: "partially_paid" };
  }
  if (params.dueDate && params.todayIso > params.dueDate) {
    return { balanceAmount: balance, status: "overdue" };
  }
  return { balanceAmount: balance, status: "pending" };
}

export function validateAndApplyPaymentAmount(params: {
  requestedAmount: number;
  currentBalance: number;
  policy: ExcessPaymentPolicy;
}): { valid: boolean; appliedAmount: number; error?: string } {
  const req = roundCurrency(params.requestedAmount);
  const bal = roundCurrency(params.currentBalance);
  if (!Number.isFinite(req) || req <= 0) {
    return { valid: false, appliedAmount: 0, error: "Payment amount must be greater than 0." };
  }
  if (bal <= 0) {
    return { valid: false, appliedAmount: 0, error: "This fee record has no outstanding balance." };
  }
  if (req > bal) {
    if (params.policy === "cap_to_balance") {
      return { valid: true, appliedAmount: bal };
    }
    return {
      valid: false,
      appliedAmount: 0,
      error: `Payment amount (${req}) exceeds outstanding balance (${bal}).`,
    };
  }
  return { valid: true, appliedAmount: req };
}

/**
 * Formats a parent/guardian WhatsApp number for wa.me Click-to-Chat.
 * - Appends '91' ONLY if the stored number is a 10-digit Indian mobile number (starts with 6-9) without a country code.
 * - Preserves already-international numbers (e.g. +971..., +1..., 9198...).
 * - Returns null if missing or invalid.
 */
export function formatWhatsAppNumber(rawPhone: string | null | undefined): string | null {
  if (!rawPhone) return null;
  const trimmed = rawPhone.trim();
  if (!trimmed) return null;

  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) {
    return null;
  }

  if (hasPlus) {
    return digits;
  }

  // Indian 10-digit mobile without country code (starts with 6, 7, 8, or 9)
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return `91${digits}`;
  }

  // Leading 0 followed by 10-digit Indian mobile (e.g. 09876543210)
  if (digits.length === 11 && /^0[6-9]\d{9}$/.test(digits)) {
    return `91${digits.slice(1)}`;
  }

  // Already has country code (e.g. 91..., 971..., 44..., 1...)
  if (digits.length >= 11) {
    return digits;
  }

  return null;
}

export interface WhatsAppReminderParams {
  studentName: string;
  className: string;
  feePeriod: string;
  totalFee: number;
  amountPaid: number;
  balance: number;
  dueDate: string;
  institutionName: string;
  language?: "en" | "ml";
}

export function buildWhatsAppReminderMessage(p: WhatsAppReminderParams): string {
  const fmt = (n: number) => `₹${roundCurrency(n).toLocaleString("en-IN")}`;
  if (p.language === "ml") {
    return [
      "അസ്സലാമു അലൈക്കും,",
      "",
      "പ്രിയ രക്ഷിതാവേ,",
      "",
      "നിങ്ങളുടെ മകൻ/മകൾക്കുള്ള മദ്രസ ഫീസ് സംബന്ധിച്ച ഓർമ്മപ്പെടുത്തലാണിത്.",
      "",
      `വിദ്യാർത്ഥി: ${p.studentName}`,
      `ക്ലാസ്: ${p.className || "—"}`,
      `ഫീസ് കാലയളവ്: ${p.feePeriod}`,
      `ആകെ ഫീസ്: ${fmt(p.totalFee)}`,
      `അടച്ച തുക: ${fmt(p.amountPaid)}`,
      `ബാക്കി തുക: ${fmt(p.balance)}`,
      `അവസാന തീയതി: ${p.dueDate}`,
      "",
      "ദയവായി ബാക്കി തുക എത്രയും വേഗം അടയ്ക്കണമെന്ന് അഭ്യർത്ഥിക്കുന്നു.",
      "ഇതിനകം ഫീസ് അടച്ചിട്ടുണ്ടെങ്കിൽ ഈ സന്ദേശം അവഗണിക്കുക അല്ലെങ്കിൽ മദ്രസ ഓഫീസുമായി ബന്ധപ്പെടുക.",
      "",
      "നന്ദി.",
      p.institutionName,
    ].join("\n");
  }

  return [
    "Assalamu Alaikum,",
    "",
    "Dear Parent/Guardian,",
    "",
    "This is a friendly reminder regarding the Madrasa fee payment for your child.",
    "",
    `Student Name: ${p.studentName}`,
    `Class: ${p.className || "—"}`,
    `Fee Period: ${p.feePeriod}`,
    `Total Fee: ${fmt(p.totalFee)}`,
    `Amount Paid: ${fmt(p.amountPaid)}`,
    `Outstanding Balance: ${fmt(p.balance)}`,
    `Due Date: ${p.dueDate}`,
    "",
    "Kindly arrange to clear the pending amount at your earliest convenience.",
    "",
    "If you have already made the payment, please ignore this reminder or contact the Madrasa administration.",
    "",
    "Thank you.",
    "",
    p.institutionName,
  ].join("\n");
}

export function buildWhatsAppClickToChatUrl(
  rawPhone: string | null | undefined,
  message: string
): string | null {
  const formatted = formatWhatsAppNumber(rawPhone);
  if (!formatted) return null;
  return `https://wa.me/${formatted}?text=${encodeURIComponent(message)}`;
}

export interface FeeReportSummary {
  totalExpected: number;
  totalVerifiedCollected: number;
  totalPending: number;
  totalOverdue: number;
  fullyPaidStudents: number;
  partiallyPaidStudents: number;
  pendingStudents: number;
  overdueStudents: number;
  pendingVerificationPayments: number;
}

export function computeFeeReportSummary(
  records: FeeRecordLike[],
  payments: FeePaymentLike[]
): FeeReportSummary {
  const totalExpected = roundCurrency(
    records.reduce((sum, r) => sum + (r.status === "waived" ? 0 : r.totalPayable), 0)
  );
  const totalVerifiedCollected = roundCurrency(
    payments
      .filter((p) => p.status === "verified")
      .reduce((sum, p) => sum + p.amount, 0)
  );
  const totalPending = roundCurrency(
    records.reduce((sum, r) => sum + r.balanceAmount, 0)
  );
  const totalOverdue = roundCurrency(
    records
      .filter((r) => r.status === "overdue")
      .reduce((sum, r) => sum + r.balanceAmount, 0)
  );

  const byStudent: Record<string, FeeRecordLike[]> = {};
  for (const r of records) {
    if (!byStudent[r.studentId]) byStudent[r.studentId] = [];
    byStudent[r.studentId].push(r);
  }

  let fullyPaidStudents = 0;
  let partiallyPaidStudents = 0;
  let pendingStudents = 0;
  let overdueStudents = 0;

  for (const stuRecords of Object.values(byStudent)) {
    const hasOverdue = stuRecords.some((r) => r.status === "overdue");
    const hasPartial = stuRecords.some((r) => r.status === "partially_paid");
    const allCleared = stuRecords.every(
      (r) => r.status === "paid" || r.status === "waived"
    );
    if (allCleared) {
      fullyPaidStudents++;
    } else if (hasOverdue) {
      overdueStudents++;
    } else if (hasPartial) {
      partiallyPaidStudents++;
    } else {
      pendingStudents++;
    }
  }

  const pendingVerificationPayments = payments.filter(
    (p) => p.status === "pending_verification"
  ).length;

  return {
    totalExpected,
    totalVerifiedCollected,
    totalPending,
    totalOverdue,
    fullyPaidStudents,
    partiallyPaidStudents,
    pendingStudents,
    overdueStudents,
    pendingVerificationPayments,
  };
}
