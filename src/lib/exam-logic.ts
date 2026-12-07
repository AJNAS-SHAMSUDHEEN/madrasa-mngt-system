export type ExamStatus = "scheduled" | "published";

export interface ExamDoc {
  id: string;
  tenantId: string;
  title: string;
  classId: string;
  className: string;
  examDate: string;
  subject: string;
  maxMarks: number;
  passMarks: number;
  status: ExamStatus;
  createdBy: string;
  createdByName: string;
  createdAt: string;
}

export interface ExamResultDoc {
  id: string;
  tenantId: string;
  examId: string;
  examTitle: string;
  examDate: string;
  subject: string;
  classId: string;
  className: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  marksObtained: number;
  maxMarks: number;
  passMarks: number;
  grade: string;
  isAbsent: boolean;
  remarks: string;
  markedBy: string;
  markedByName: string;
  updatedAt: string;
}

export interface ReportCardSummary {
  totalExams: number;
  passedCount: number;
  failedCount: number;
  absentCount: number;
  totalObtained: number;
  totalMax: number;
  percentage: number;
  overallGrade: string;
}

/**
 * Deterministic document ID for a student's result in an exam.
 */
export function buildExamResultId(
  tenantId: string,
  examId: string,
  studentId: string
): string {
  return `${tenantId}_${examId}_${studentId}`;
}

/**
 * Computes letter grade for an exam score, accounting for absence and pass threshold.
 */
export function computeExamGrade(
  marksObtained: number,
  maxMarks: number,
  passMarks: number,
  isAbsent = false
): string {
  if (isAbsent) return "AB";
  if (maxMarks <= 0) return "—";
  if (marksObtained < passMarks) return "F";
  const pct = (marksObtained / maxMarks) * 100;
  if (pct >= 90) return "A+";
  if (pct >= 80) return "A";
  if (pct >= 70) return "B+";
  if (pct >= 60) return "B";
  if (pct >= 50) return "C";
  return "D";
}

/**
 * Aggregates overall report card totals across published exam results for a student.
 */
export function computeReportCardSummary(
  results: ExamResultDoc[]
): ReportCardSummary {
  if (results.length === 0) {
    return {
      totalExams: 0,
      passedCount: 0,
      failedCount: 0,
      absentCount: 0,
      totalObtained: 0,
      totalMax: 0,
      percentage: 0,
      overallGrade: "—",
    };
  }

  let passedCount = 0;
  let failedCount = 0;
  let absentCount = 0;
  let totalObtained = 0;
  let totalMax = 0;

  for (const r of results) {
    totalMax += r.maxMarks;
    if (r.isAbsent) {
      absentCount++;
    } else {
      totalObtained += r.marksObtained;
      if (r.marksObtained >= r.passMarks) passedCount++;
      else failedCount++;
    }
  }

  const percentage =
    totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;

  let overallGrade = "F";
  if (failedCount === 0 && absentCount === 0) {
    overallGrade = computeExamGrade(totalObtained, totalMax, 0, false);
  } else if (percentage >= 50) {
    overallGrade = computeExamGrade(totalObtained, totalMax, 0, false);
  }

  return {
    totalExams: results.length,
    passedCount,
    failedCount,
    absentCount,
    totalObtained: Math.round(totalObtained * 10) / 10,
    totalMax: Math.round(totalMax * 10) / 10,
    percentage,
    overallGrade,
  };
}
