export type LeaveStatus = "pending" | "approved" | "rejected";

export interface LeaveRequestDoc {
  id: string;
  tenantId: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  classId: string;
  className: string;
  parentUid: string;
  parentName: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: LeaveStatus;
  reviewedBy: string;
  reviewedByName: string;
  reviewNotes: string;
  reviewedAt: string;
  createdAt: string;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Expands an inclusive YYYY-MM-DD date range into an ordered array of YYYY-MM-DD strings.
 * Uses UTC date arithmetic to avoid timezone/DST drift and caps at maxDays (default 30).
 */
export function expandDateRange(
  fromDate: string,
  toDate: string,
  maxDays = 30
): string[] {
  if (!ISO_DATE_RE.test(fromDate) || !ISO_DATE_RE.test(toDate)) {
    throw new Error("Dates must be in YYYY-MM-DD format.");
  }
  const [fy, fm, fd] = fromDate.split("-").map(Number);
  const [ty, tm, td] = toDate.split("-").map(Number);

  const start = Date.UTC(fy, fm - 1, fd);
  const end = Date.UTC(ty, tm - 1, td);

  if (Number.isNaN(start) || Number.isNaN(end) || end < start) {
    throw new Error("End date must be on or after start date.");
  }

  const diffDays = Math.floor((end - start) / 86_400_000) + 1;
  if (diffDays > maxDays) {
    throw new Error(`Leave duration cannot exceed ${maxDays} days.`);
  }

  const dates: string[] = [];
  for (let i = 0; i < diffDays; i++) {
    const dt = new Date(start + i * 86_400_000);
    dates.push(dt.toISOString().slice(0, 10));
  }
  return dates;
}

export interface ExcusedAttendancePayload {
  id: string;
  tenantId: string;
  classId: string;
  className: string;
  studentId: string;
  date: string;
  status: "excused";
  remarks: string;
  markedBy: string;
  markedByName: string;
  updatedAt: string;
}

/**
 * Builds deterministic attendance_records payloads marked as 'excused'
 * for every date in an approved leave request.
 */
export function buildExcusedAttendanceEntries(
  leave: Pick<
    LeaveRequestDoc,
    "tenantId" | "classId" | "className" | "studentId" | "fromDate" | "toDate" | "reason"
  >,
  reviewerUid: string,
  reviewerName: string,
  nowIso = new Date().toISOString()
): ExcusedAttendancePayload[] {
  const dates = expandDateRange(leave.fromDate, leave.toDate);
  const cleanReason = leave.reason.trim().slice(0, 420);
  const remarks = cleanReason ? `Approved leave: ${cleanReason}` : "Approved leave";

  return dates.map((date) => ({
    id: `${leave.tenantId}_${leave.classId}_${leave.studentId}_${date}`,
    tenantId: leave.tenantId,
    classId: leave.classId,
    className: leave.className,
    studentId: leave.studentId,
    date,
    status: "excused",
    remarks: remarks.slice(0, 500),
    markedBy: reviewerUid,
    markedByName: reviewerName.trim(),
    updatedAt: nowIso,
  }));
}
