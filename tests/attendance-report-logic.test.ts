import test from "node:test";
import assert from "node:assert/strict";
import {
  buildClassAttendanceSummary,
  buildStudentAttendanceCsv,
  buildStudentAttendanceReport,
  computeAttendancePercentage,
} from "../src/lib/attendance-report-logic.ts";
import type { AttendanceRecordDoc } from "../src/lib/firestore-service.ts";

function makeAtt(
  overrides: Partial<AttendanceRecordDoc>
): AttendanceRecordDoc {
  return {
    id: "r1",
    tenantId: "t1",
    classId: "c1",
    className: "Class 1",
    studentId: "s1",
    date: "2026-12-08",
    status: "present",
    remarks: "",
    markedBy: "u1",
    markedByName: "Usthad",
    updatedAt: "2026-12-08T10:00:00.000Z",
    ...overrides,
  };
}

test("computeAttendancePercentage counts present + late out of total", () => {
  assert.equal(computeAttendancePercentage(0, 0, 0), 0);
  assert.equal(computeAttendancePercentage(8, 1, 10), 90);
});

test("buildClassAttendanceSummary filters by month and aggregates per class", () => {
  const rows = buildClassAttendanceSummary(
    [{ id: "c1", name: "Class 1", teacherName: "Usthad Ali" }],
    [{ id: "s1", classId: "c1", status: "active" }],
    [
      makeAtt({ id: "1", date: "2026-12-01", status: "present" }),
      makeAtt({ id: "2", date: "2026-12-02", status: "absent" }),
      makeAtt({ id: "3", date: "2026-11-30", status: "present" }),
    ],
    "2026-12"
  );

  assert.equal(rows.length, 1);
  assert.equal(rows[0].totalMarked, 2);
  assert.equal(rows[0].present, 1);
  assert.equal(rows[0].absent, 1);
  assert.equal(rows[0].attendanceRate, 50);
});

test("buildStudentAttendanceReport and CSV export format correctly", () => {
  const rows = buildStudentAttendanceReport(
    [{ id: "c1", name: "Class 1" }],
    [{ id: "s1", rollNumber: "01", name: "Amina", classId: "c1", status: "active" }],
    [makeAtt({ studentId: "s1", date: "2026-12-05", status: "late" })],
    "2026-12"
  );

  assert.equal(rows.length, 1);
  assert.equal(rows[0].late, 1);
  assert.equal(rows[0].attendanceRate, 100);

  const csv = buildStudentAttendanceCsv(rows);
  assert.match(csv, /^Roll No,Student Name,Class/);
  assert.match(csv, /01,Amina,Class 1,1,0,1,0,0,100%/);
});
