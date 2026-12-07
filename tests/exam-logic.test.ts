import test from "node:test";
import assert from "node:assert/strict";
import {
  buildExamResultId,
  computeExamGrade,
  computeReportCardSummary,
  type ExamResultDoc,
} from "../src/lib/exam-logic.ts";

function makeResult(overrides: Partial<ExamResultDoc>): ExamResultDoc {
  return {
    id: "t1_e1_s1",
    tenantId: "t1",
    examId: "e1",
    examTitle: "Half Yearly",
    examDate: "2026-12-01",
    subject: "Fiqh",
    classId: "c1",
    className: "Class 1",
    studentId: "s1",
    studentName: "Zayd",
    rollNumber: "01",
    marksObtained: 85,
    maxMarks: 100,
    passMarks: 35,
    grade: "A",
    isAbsent: false,
    remarks: "",
    markedBy: "u1",
    markedByName: "Usthad",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

test("buildExamResultId returns deterministic composite ID", () => {
  assert.equal(buildExamResultId("t1", "ex1", "stu1"), "t1_ex1_stu1");
});

test("computeExamGrade handles absent, fail, and percentage tiers", () => {
  assert.equal(computeExamGrade(0, 100, 35, true), "AB");
  assert.equal(computeExamGrade(30, 100, 35, false), "F");
  assert.equal(computeExamGrade(92, 100, 35, false), "A+");
  assert.equal(computeExamGrade(80, 100, 35, false), "A");
  assert.equal(computeExamGrade(65, 100, 35, false), "B");
  assert.equal(computeExamGrade(40, 100, 35, false), "D");
});

test("computeReportCardSummary aggregates passed, failed, absent, and percentage", () => {
  const summary = computeReportCardSummary([
    makeResult({ marksObtained: 90, maxMarks: 100, passMarks: 35 }),
    makeResult({
      examId: "e2",
      subject: "Tajweed",
      marksObtained: 70,
      maxMarks: 100,
      passMarks: 35,
    }),
    makeResult({
      examId: "e3",
      subject: "Arabic",
      marksObtained: 0,
      maxMarks: 50,
      passMarks: 18,
      isAbsent: true,
    }),
  ]);

  assert.equal(summary.totalExams, 3);
  assert.equal(summary.passedCount, 2);
  assert.equal(summary.failedCount, 0);
  assert.equal(summary.absentCount, 1);
  assert.equal(summary.totalObtained, 160);
  assert.equal(summary.totalMax, 250);
  assert.equal(summary.percentage, 64);
  assert.equal(summary.overallGrade, "B");
});
