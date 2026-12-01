import test from "node:test";
import assert from "node:assert/strict";
import {
  allocateInstallmentPayments,
  buildFeeRecordId,
  buildInstallments,
  buildWhatsAppClickToChatUrl,
  buildWhatsAppReminderMessage,
  computeEffectiveFeeAmount,
  computeFeeRecordStatus,
  computeFeeReportSummary,
  formatReceiptNumber,
  formatWhatsAppNumber,
  validateAndApplyPaymentAmount,
} from "../src/lib/fee-logic.ts";

test("computeEffectiveFeeAmount applies custom amount and discount without going negative", () => {
  assert.equal(computeEffectiveFeeAmount({ planAmount: 900 }), 900);
  assert.equal(computeEffectiveFeeAmount({ planAmount: 900, discountAmount: 200 }), 700);
  assert.equal(
    computeEffectiveFeeAmount({ planAmount: 900, customAmount: 600, discountAmount: 100 }),
    500
  );
  assert.equal(
    computeEffectiveFeeAmount({ planAmount: 500, discountAmount: 800 }),
    0
  );
});

test("buildFeeRecordId creates deterministic ID to prevent duplicate monthly fees", () => {
  const id1 = buildFeeRecordId({
    tenantId: "t1",
    studentId: "s1",
    planId: "p1",
    feePeriod: "2026-06",
  });
  const id2 = buildFeeRecordId({
    tenantId: "t1",
    studentId: "s1",
    planId: "p1",
    feePeriod: "2026-06",
  });
  const idDifferentMonth = buildFeeRecordId({
    tenantId: "t1",
    studentId: "s1",
    planId: "p1",
    feePeriod: "2026-07",
  });
  assert.equal(id1, id2);
  assert.notEqual(id1, idDifferentMonth);
});

test("buildInstallments splits ₹900 into 3 equal installments of ₹300 with separate due dates", () => {
  const installments = buildInstallments({
    totalPayable: 900,
    installmentCount: 3,
    baseDueDate: "2026-06-05",
  });
  assert.equal(installments.length, 3);
  assert.deepEqual(
    installments.map((i) => i.amount),
    [300, 300, 300]
  );
  assert.deepEqual(
    installments.map((i) => i.dueDate),
    ["2026-06-05", "2026-06-15", "2026-06-25"]
  );
});

test("buildInstallments handles uneven amounts without rounding drift", () => {
  const installments = buildInstallments({
    totalPayable: 1000,
    installmentCount: 3,
    baseDueDate: "2026-06-01",
  });
  const sum = installments.reduce((acc, i) => acc + i.amount, 0);
  assert.equal(Math.round(sum * 100) / 100, 1000);
});

test("allocateInstallmentPayments marks paid, partial, and pending installments accurately", () => {
  const base = buildInstallments({
    totalPayable: 900,
    installmentCount: 3,
    baseDueDate: "2026-06-05",
  });
  const afterFirst = allocateInstallmentPayments(base, 300);
  assert.deepEqual(
    afterFirst.map((i) => i.status),
    ["paid", "pending", "pending"]
  );

  const afterPartialSecond = allocateInstallmentPayments(base, 450);
  assert.deepEqual(
    afterPartialSecond.map((i) => i.status),
    ["paid", "partial", "pending"]
  );
  assert.equal(afterPartialSecond[1].paidAmount, 150);

  const afterFull = allocateInstallmentPayments(base, 900);
  assert.deepEqual(
    afterFull.map((i) => i.status),
    ["paid", "paid", "paid"]
  );
});

test("computeFeeRecordStatus distinguishes paid, partially_paid, pending, overdue, pending_verification, and waived", () => {
  assert.deepEqual(
    computeFeeRecordStatus({
      totalPayable: 900,
      paidAmount: 900,
      pendingVerificationAmount: 0,
      dueDate: "2026-06-05",
      todayIso: "2026-06-10",
    }),
    { balanceAmount: 0, status: "paid" }
  );

  assert.deepEqual(
    computeFeeRecordStatus({
      totalPayable: 900,
      paidAmount: 300,
      pendingVerificationAmount: 0,
      dueDate: "2026-06-05",
      todayIso: "2026-06-10",
    }),
    { balanceAmount: 600, status: "partially_paid" }
  );

  assert.deepEqual(
    computeFeeRecordStatus({
      totalPayable: 900,
      paidAmount: 0,
      pendingVerificationAmount: 300,
      dueDate: "2026-06-05",
      todayIso: "2026-06-10",
    }),
    { balanceAmount: 900, status: "pending_verification" }
  );

  assert.deepEqual(
    computeFeeRecordStatus({
      totalPayable: 900,
      paidAmount: 0,
      pendingVerificationAmount: 0,
      dueDate: "2026-06-05",
      todayIso: "2026-06-10",
    }),
    { balanceAmount: 900, status: "overdue" }
  );

  assert.deepEqual(
    computeFeeRecordStatus({
      totalPayable: 900,
      paidAmount: 0,
      pendingVerificationAmount: 0,
      dueDate: "2026-06-20",
      todayIso: "2026-06-10",
    }),
    { balanceAmount: 900, status: "pending" }
  );

  assert.deepEqual(
    computeFeeRecordStatus({
      totalPayable: 900,
      paidAmount: 0,
      pendingVerificationAmount: 0,
      dueDate: "2026-06-05",
      todayIso: "2026-06-10",
      isWaived: true,
    }),
    { balanceAmount: 0, status: "waived" }
  );
});

test("validateAndApplyPaymentAmount prevents negative outstanding balance", () => {
  const rejected = validateAndApplyPaymentAmount({
    requestedAmount: 1000,
    currentBalance: 600,
    policy: "reject",
  });
  assert.equal(rejected.valid, false);

  const capped = validateAndApplyPaymentAmount({
    requestedAmount: 1000,
    currentBalance: 600,
    policy: "cap_to_balance",
  });
  assert.equal(capped.valid, true);
  assert.equal(capped.appliedAmount, 600);

  const invalidZero = validateAndApplyPaymentAmount({
    requestedAmount: 0,
    currentBalance: 600,
    policy: "reject",
  });
  assert.equal(invalidZero.valid, false);
});

test("formatReceiptNumber produces unique formatted receipt numbers", () => {
  const r1 = formatReceiptNumber("ALNOOR", 1);
  const r2 = formatReceiptNumber("ALNOOR", 2);
  assert.equal(r1, "ALNOOR-00001");
  assert.equal(r2, "ALNOOR-00002");
  assert.notEqual(r1, r2);
});

test("formatWhatsAppNumber handles Indian 10-digit numbers, international numbers, and missing/invalid numbers", () => {
  assert.equal(formatWhatsAppNumber("8921202909"), "918921202909");
  assert.equal(formatWhatsAppNumber("08921202909"), "918921202909");
  assert.equal(formatWhatsAppNumber("+91 89212-02909"), "918921202909");
  assert.equal(formatWhatsAppNumber("+971 50 123 4567"), "971501234567");
  assert.equal(formatWhatsAppNumber("+1 (555) 234-5678"), "15552345678");
  assert.equal(formatWhatsAppNumber(""), null);
  assert.equal(formatWhatsAppNumber("1234"), null);
});

test("buildWhatsAppReminderMessage and buildWhatsAppClickToChatUrl support English & Malayalam", () => {
  const msgEn = buildWhatsAppReminderMessage({
    studentName: "Yusuf Ali",
    className: "Hifz Morning",
    feePeriod: "2026-06",
    totalFee: 900,
    amountPaid: 300,
    balance: 600,
    dueDate: "2026-06-10",
    institutionName: "Al-Noor Academy",
    language: "en",
  });
  assert.match(msgEn, /Yusuf Ali/);
  assert.match(msgEn, /₹600/);
  assert.match(msgEn, /Al-Noor Academy/);

  const msgMl = buildWhatsAppReminderMessage({
    studentName: "Yusuf Ali",
    className: "Hifz Morning",
    feePeriod: "2026-06",
    totalFee: 900,
    amountPaid: 300,
    balance: 600,
    dueDate: "2026-06-10",
    institutionName: "Al-Noor Academy",
    language: "ml",
  });
  assert.match(msgMl, /അസ്സലാമു അലൈക്കും/);
  assert.match(msgMl, /Yusuf Ali/);

  const url = buildWhatsAppClickToChatUrl("8921202909", msgEn);
  assert.ok(url?.startsWith("https://wa.me/918921202909?text="));
  assert.equal(buildWhatsAppClickToChatUrl("", msgEn), null);
});

test("computeFeeReportSummary excludes unverified payments from verified collections", () => {
  const records = [
    {
      id: "r1",
      tenantId: "t1",
      studentId: "s1",
      classId: "c1",
      planId: "p1",
      category: "monthly" as const,
      academicYear: "2026-27",
      feePeriod: "2026-06",
      dueDate: "2026-06-05",
      totalPayable: 900,
      paidAmount: 900,
      pendingVerificationAmount: 0,
      balanceAmount: 0,
      status: "paid" as const,
      installments: [],
    },
    {
      id: "r2",
      tenantId: "t1",
      studentId: "s2",
      classId: "c1",
      planId: "p1",
      category: "monthly" as const,
      academicYear: "2026-27",
      feePeriod: "2026-06",
      dueDate: "2026-06-05",
      totalPayable: 900,
      paidAmount: 300,
      pendingVerificationAmount: 300,
      balanceAmount: 600,
      status: "partially_paid" as const,
      installments: [],
    },
  ];

  const payments = [
    {
      id: "pay1",
      tenantId: "t1",
      feeRecordId: "r1",
      studentId: "s1",
      classId: "c1",
      amount: 900,
      paymentDate: "2026-06-02",
      status: "verified" as const,
    },
    {
      id: "pay2",
      tenantId: "t1",
      feeRecordId: "r2",
      studentId: "s2",
      classId: "c1",
      amount: 300,
      paymentDate: "2026-06-03",
      status: "verified" as const,
    },
    {
      id: "pay3",
      tenantId: "t1",
      feeRecordId: "r2",
      studentId: "s2",
      classId: "c1",
      amount: 300,
      paymentDate: "2026-06-04",
      status: "pending_verification" as const,
    },
  ];

  const report = computeFeeReportSummary(records, payments);
  assert.equal(report.totalExpected, 1800);
  assert.equal(report.totalVerifiedCollected, 1200); // pay3 excluded
  assert.equal(report.totalPending, 600);
  assert.equal(report.fullyPaidStudents, 1);
  assert.equal(report.partiallyPaidStudents, 1);
  assert.equal(report.pendingVerificationPayments, 1);
});
