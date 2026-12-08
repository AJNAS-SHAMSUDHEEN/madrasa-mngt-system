import test from "node:test";
import assert from "node:assert/strict";
import {
  computeStaffWorkload,
  countStaffLeaveSummary,
  type StaffLeaveRequestDoc,
} from "../src/lib/staff-logic.ts";

test("computeStaffWorkload maps assigned classes per teacher", () => {
  const result = computeStaffWorkload(
    [
      { uid: "t2", name: "Zayd", email: "z@m.com", role: "teacher", status: "suspended" },
      { uid: "t1", name: "Amina", email: "a@m.com", role: "teacher", status: "active" },
    ],
    [
      { id: "c1", name: "Class 1", teacherId: "t1", schedule: "Morning" },
      { id: "c2", name: "Class 2", teacherId: "t1", schedule: "Evening" },
    ]
  );

  assert.equal(result[0].name, "Amina");
  assert.equal(result[0].assignedClassCount, 2);
  assert.equal(result[1].name, "Zayd");
  assert.equal(result[1].status, "suspended");
  assert.equal(result[1].assignedClassCount, 0);
});

test("countStaffLeaveSummary counts pending, approved, and rejected requests", () => {
  const mk = (status: StaffLeaveRequestDoc["status"]): StaffLeaveRequestDoc => ({
    id: "r1",
    tenantId: "t1",
    teacherId: "u1",
    teacherName: "Usthad",
    fromDate: "2026-12-08",
    toDate: "2026-12-08",
    leaveType: "casual",
    reason: "Personal",
    status,
    reviewedBy: "",
    reviewedByName: "",
    reviewNotes: "",
    reviewedAt: "",
    createdAt: "2026-12-08T08:00:00.000Z",
  });

  const summary = countStaffLeaveSummary([
    mk("pending"),
    mk("approved"),
    mk("approved"),
    mk("rejected"),
  ]);

  assert.deepEqual(summary, {
    total: 4,
    pending: 1,
    approved: 2,
    rejected: 1,
  });
});
