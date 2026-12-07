import test from "node:test";
import assert from "node:assert/strict";
import {
  buildHifzRecordId,
  computeHifzSummary,
  sanitizeHifzPages,
  type HifzRecordDoc,
} from "../src/lib/hifz-logic.ts";

function makeRecord(overrides: Partial<HifzRecordDoc>): HifzRecordDoc {
  return {
    id: "t1_c1_s1_2026-12-01",
    tenantId: "t1",
    classId: "c1",
    className: "Hifz A",
    studentId: "s1",
    studentName: "Amina",
    date: "2026-12-01",
    trackType: "hifz",
    sabaq: "",
    sabqi: "",
    manzil: "",
    pages: 0,
    quality: "good",
    remarks: "",
    markedBy: "u1",
    markedByName: "Usthad",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

test("buildHifzRecordId produces deterministic daily ID", () => {
  assert.equal(
    buildHifzRecordId("tenantA", "class1", "stu9", "2026-12-07"),
    "tenantA_class1_stu9_2026-12-07"
  );
});

test("sanitizeHifzPages clamps invalid, negative, and >604 values", () => {
  assert.equal(sanitizeHifzPages(-2), 0);
  assert.equal(sanitizeHifzPages("abc"), 0);
  assert.equal(sanitizeHifzPages(2.34), 2.3);
  assert.equal(sanitizeHifzPages(999), 604);
});

test("computeHifzSummary aggregates pages, quality counts, and latest lessons", () => {
  const summary = computeHifzSummary([
    makeRecord({
      date: "2026-12-05",
      sabaq: "Surah Mulk 1-10",
      sabqi: "Juz 29 p.1-3",
      manzil: "Juz 30",
      pages: 1.5,
      quality: "excellent",
    }),
    makeRecord({
      date: "2026-12-07",
      sabaq: "Surah Mulk 11-20",
      sabqi: "",
      manzil: "Juz 30",
      pages: 2,
      quality: "needs_practice",
    }),
  ]);

  assert.equal(summary.totalEntries, 2);
  assert.equal(summary.totalPages, 3.5);
  assert.equal(summary.excellentCount, 1);
  assert.equal(summary.goodCount, 0);
  assert.equal(summary.needsPracticeCount, 1);
  assert.equal(summary.latestEntry?.date, "2026-12-07");
  assert.equal(summary.latestSabaq, "Surah Mulk 11-20");
  assert.equal(summary.latestSabqi, "Juz 29 p.1-3");
  assert.equal(summary.latestManzil, "Juz 30");
});

test("computeHifzSummary handles empty records", () => {
  const empty = computeHifzSummary([]);
  assert.equal(empty.totalEntries, 0);
  assert.equal(empty.totalPages, 0);
  assert.equal(empty.latestEntry, null);
});
