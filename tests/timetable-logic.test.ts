import test from "node:test";
import assert from "node:assert/strict";
import {
  findTimeConflict,
  groupSlotsByDay,
  isValidTimeRange,
  type TimetableSlotDoc,
} from "../src/lib/timetable-logic.ts";

function makeSlot(overrides: Partial<TimetableSlotDoc>): TimetableSlotDoc {
  return {
    id: "slot1",
    tenantId: "t1",
    classId: "c1",
    className: "Class 1",
    teacherId: "u1",
    teacherName: "Usthad",
    dayOfWeek: "mon",
    startTime: "07:00",
    endTime: "07:45",
    subject: "Quran",
    room: "Room 1",
    createdAt: "2026-12-08T08:00:00.000Z",
    ...overrides,
  };
}

test("isValidTimeRange validates HH:MM format and ordering", () => {
  assert.equal(isValidTimeRange("07:00", "07:45"), true);
  assert.equal(isValidTimeRange("07:45", "07:00"), false);
  assert.equal(isValidTimeRange("07:00", "07:00"), false);
  assert.equal(isValidTimeRange("25:00", "26:00"), false);
});

test("findTimeConflict detects overlapping class or teacher slots on the same day", () => {
  const existing = [
    makeSlot({ id: "s1", classId: "c1", teacherId: "u1", dayOfWeek: "mon", startTime: "07:00", endTime: "07:45" }),
  ];

  // Overlapping same class
  assert.ok(
    findTimeConflict(existing, {
      classId: "c1",
      teacherId: "u2",
      dayOfWeek: "mon",
      startTime: "07:30",
      endTime: "08:15",
    })
  );

  // Overlapping same teacher in different class
  assert.ok(
    findTimeConflict(existing, {
      classId: "c2",
      teacherId: "u1",
      dayOfWeek: "mon",
      startTime: "07:15",
      endTime: "08:00",
    })
  );

  // Back-to-back (07:45 - 08:30) is NOT a conflict
  assert.equal(
    findTimeConflict(existing, {
      classId: "c1",
      teacherId: "u1",
      dayOfWeek: "mon",
      startTime: "07:45",
      endTime: "08:30",
    }),
    null
  );
});

test("groupSlotsByDay groups and sorts slots by startTime", () => {
  const grouped = groupSlotsByDay([
    makeSlot({ id: "b", dayOfWeek: "mon", startTime: "08:00", endTime: "08:45" }),
    makeSlot({ id: "a", dayOfWeek: "mon", startTime: "07:00", endTime: "07:45" }),
    makeSlot({ id: "c", dayOfWeek: "fri", startTime: "09:00", endTime: "09:45" }),
  ]);

  assert.deepEqual(
    grouped.mon.map((s) => s.id),
    ["a", "b"]
  );
  assert.deepEqual(
    grouped.fri.map((s) => s.id),
    ["c"]
  );
  assert.equal(grouped.tue.length, 0);
});
