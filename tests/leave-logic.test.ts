import test from "node:test";
import assert from "node:assert/strict";
import {
  buildExcusedAttendanceEntries,
  expandDateRange,
} from "../src/lib/leave-logic.ts";

test("expandDateRange expands inclusive YYYY-MM-DD dates across month boundaries", () => {
  assert.deepEqual(expandDateRange("2026-12-30", "2027-01-02"), [
    "2026-12-30",
    "2026-12-31",
    "2027-01-01",
    "2027-01-02",
  ]);
});

test("expandDateRange handles single-day leave and rejects invalid or >30d ranges", () => {
  assert.deepEqual(expandDateRange("2026-12-07", "2026-12-07"), ["2026-12-07"]);
  assert.throws(() => expandDateRange("2026-12-10", "2026-12-07"));
  assert.throws(() => expandDateRange("2026-01-01", "2026-02-15"));
});

test("buildExcusedAttendanceEntries creates deterministic excused attendance records", () => {
  const entries = buildExcusedAttendanceEntries(
    {
      tenantId: "t1",
      classId: "c1",
      className: "Class 1",
      studentId: "s1",
      fromDate: "2026-12-07",
      toDate: "2026-12-08",
      reason: "Family function",
    },
    "teacher1",
    "Usthad Ali",
    "2026-12-07T10:00:00.000Z"
  );

  assert.equal(entries.length, 2);
  assert.equal(entries[0].id, "t1_c1_s1_2026-12-07");
  assert.equal(entries[1].id, "t1_c1_s1_2026-12-08");
  assert.equal(entries[0].status, "excused");
  assert.equal(entries[0].remarks, "Approved leave: Family function");
  assert.equal(entries[0].markedBy, "teacher1");
});
