import test from "node:test";
import assert from "node:assert/strict";
import {
  buildTarbiyahRecordId,
  computeTarbiyahSummary,
  sanitizePrayersCount,
  type TarbiyahRecordDoc,
} from "../src/lib/tarbiyah-logic.ts";

function makeRecord(
  overrides: Partial<TarbiyahRecordDoc>
): TarbiyahRecordDoc {
  return {
    id: "t1_c1_s1_2026-12-08",
    tenantId: "t1",
    classId: "c1",
    className: "Class 1",
    studentId: "s1",
    studentName: "Amina",
    date: "2026-12-08",
    salahStatus: "all_five",
    prayersCompleted: 5,
    duaTopic: "Dua before eating",
    duaStatus: "memorized",
    behaviour: "exemplary",
    behaviourNote: "",
    markedBy: "u1",
    markedByName: "Usthad",
    updatedAt: "2026-12-08T10:00:00.000Z",
    ...overrides,
  };
}

test("buildTarbiyahRecordId returns deterministic daily ID", () => {
  assert.equal(
    buildTarbiyahRecordId("t1", "c1", "s1", "2026-12-08"),
    "t1_c1_s1_2026-12-08"
  );
});

test("sanitizePrayersCount clamps to integer 0..5", () => {
  assert.equal(sanitizePrayersCount(-1), 0);
  assert.equal(sanitizePrayersCount("bad"), 0);
  assert.equal(sanitizePrayersCount(3.6), 4);
  assert.equal(sanitizePrayersCount(9), 5);
});

test("computeTarbiyahSummary aggregates prayers, duas, and behaviour", () => {
  const summary = computeTarbiyahSummary([
    makeRecord({
      date: "2026-12-07",
      salahStatus: "partial",
      prayersCompleted: 3,
      duaTopic: "Dua for parents",
      duaStatus: "learning",
      behaviour: "good",
    }),
    makeRecord({
      date: "2026-12-08",
      salahStatus: "all_five",
      prayersCompleted: 5,
      duaTopic: "",
      duaStatus: "memorized",
      behaviour: "exemplary",
    }),
  ]);

  assert.equal(summary.totalEntries, 2);
  assert.equal(summary.totalPrayersLogged, 8);
  assert.equal(summary.avgPrayersPerDay, 4);
  assert.equal(summary.duasMemorizedCount, 1);
  assert.equal(summary.exemplaryCount, 1);
  assert.equal(summary.goodCount, 1);
  assert.equal(summary.latestDuaTopic, "Dua for parents");
  assert.equal(summary.latestEntry?.date, "2026-12-08");
});
