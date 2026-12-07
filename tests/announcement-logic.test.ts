import test from "node:test";
import assert from "node:assert/strict";
import {
  countUnreadAnnouncements,
  filterAnnouncementsForParent,
  filterAnnouncementsForTeacher,
  type AnnouncementDoc,
} from "../src/lib/announcement-logic.ts";

function makeAnnouncement(
  overrides: Partial<AnnouncementDoc>
): AnnouncementDoc {
  return {
    id: "a1",
    tenantId: "t1",
    title: "Notice",
    body: "Details",
    audience: "all",
    classId: "",
    className: "",
    priority: "normal",
    createdBy: "admin1",
    createdByName: "Admin",
    createdByRole: "institution_admin",
    status: "active",
    createdAt: "2026-12-07T08:00:00.000Z",
    ...overrides,
  };
}

test("filterAnnouncementsForParent keeps active all-school and child-class notices newest first", () => {
  const list = [
    makeAnnouncement({
      id: "a1",
      audience: "all",
      createdAt: "2026-12-05T08:00:00.000Z",
    }),
    makeAnnouncement({
      id: "a2",
      audience: "class",
      classId: "c1",
      className: "Class 1",
      createdAt: "2026-12-07T09:00:00.000Z",
    }),
    makeAnnouncement({
      id: "a3",
      audience: "class",
      classId: "c2",
      className: "Class 2",
      createdAt: "2026-12-07T10:00:00.000Z",
    }),
    makeAnnouncement({
      id: "a4",
      audience: "all",
      status: "archived",
      createdAt: "2026-12-07T11:00:00.000Z",
    }),
  ];

  const result = filterAnnouncementsForParent(list, ["c1"]);
  assert.deepEqual(
    result.map((r) => r.id),
    ["a2", "a1"]
  );
});

test("filterAnnouncementsForTeacher scopes class announcements to assigned classes", () => {
  const list = [
    makeAnnouncement({ id: "all", audience: "all" }),
    makeAnnouncement({ id: "mine", audience: "class", classId: "c1", createdBy: "u1" }),
    makeAnnouncement({ id: "other", audience: "class", classId: "c9", createdBy: "u2" }),
  ];

  const result = filterAnnouncementsForTeacher(list, ["c1"], "u1");
  assert.deepEqual(
    result.map((r) => r.id),
    ["all", "mine"]
  );
});

test("countUnreadAnnouncements counts active notices newer than lastSeenIso", () => {
  const list = [
    makeAnnouncement({ id: "1", createdAt: "2026-12-05T08:00:00.000Z" }),
    makeAnnouncement({ id: "2", createdAt: "2026-12-07T10:00:00.000Z" }),
    makeAnnouncement({ id: "3", status: "archived", createdAt: "2026-12-07T12:00:00.000Z" }),
  ];

  assert.equal(countUnreadAnnouncements(list, null), 2);
  assert.equal(countUnreadAnnouncements(list, "2026-12-06T00:00:00.000Z"), 1);
  assert.equal(countUnreadAnnouncements(list, "2026-12-07T10:00:00.000Z"), 0);
});
