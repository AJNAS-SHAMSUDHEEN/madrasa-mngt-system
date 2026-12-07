import test from "node:test";
import assert from "node:assert/strict";
import { computeFamilySummary } from "../src/lib/parent-summary.ts";
import type { FeeRecordLike } from "../src/lib/fee-logic.ts";

function makeRecord(
  studentId: string,
  totalPayable: number,
  paidAmount: number,
  status: FeeRecordLike["status"]
): FeeRecordLike {
  return {
    id: `${studentId}_${status}`,
    tenantId: "t1",
    studentId,
    classId: "c1",
    planId: "p1",
    category: "monthly",
    academicYear: "2026-27",
    feePeriod: "2026-06",
    dueDate: "2026-06-10",
    totalPayable,
    paidAmount,
    pendingVerificationAmount: 0,
    balanceAmount: status === "waived" ? 0 : totalPayable - paidAmount,
    status,
    installments: [],
  };
}

test("computeFamilySummary aggregates attendance and fees across multiple siblings", () => {
  const summary = computeFamilySummary([
    {
      studentId: "s1",
      studentName: "Yusuf Ali",
      rollNumber: "AN-101",
      className: "Hifz Morning",
      attendanceRate: 90,
      presentDays: 9,
      totalDays: 10,
      feeRecords: [makeRecord("s1", 900, 900, "paid")],
    },
    {
      studentId: "s2",
      studentName: "Zainab Ali",
      rollNumber: "AN-102",
      className: "Tajweed",
      attendanceRate: 70,
      presentDays: 7,
      totalDays: 10,
      feeRecords: [
        makeRecord("s2", 900, 300, "partially_paid"),
        makeRecord("s2", 500, 0, "overdue"),
        makeRecord("s2", 200, 0, "waived"),
      ],
    },
  ]);

  assert.equal(summary.childCount, 2);
  assert.equal(summary.overallAttendanceRate, 80); // (9 + 7) / (10 + 10)
  assert.equal(summary.totalFee, 2300); // 900 + 900 + 500 (waived 200 excluded)
  assert.equal(summary.totalPaid, 1200); // 900 + 300
  assert.equal(summary.totalBalance, 1100); // 0 + 600 + 500
  assert.equal(summary.childrenWithOverdue, 1);
  assert.equal(summary.children[0].totalBalance, 0);
  assert.equal(summary.children[1].totalBalance, 1100);
  assert.equal(summary.children[1].hasOverdue, true);
});

test("computeFamilySummary handles empty children list cleanly", () => {
  const summary = computeFamilySummary([]);
  assert.equal(summary.childCount, 0);
  assert.equal(summary.totalFee, 0);
  assert.equal(summary.totalPaid, 0);
  assert.equal(summary.totalBalance, 0);
  assert.equal(summary.overallAttendanceRate, 100);
});
