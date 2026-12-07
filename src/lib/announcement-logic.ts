export type AnnouncementAudience = "all" | "class";
export type AnnouncementPriority = "normal" | "important" | "urgent";
export type AnnouncementStatus = "active" | "archived";

export interface AnnouncementDoc {
  id: string;
  tenantId: string;
  title: string;
  body: string;
  audience: AnnouncementAudience;
  classId: string;
  className: string;
  priority: AnnouncementPriority;
  createdBy: string;
  createdByName: string;
  createdByRole: "institution_admin" | "teacher";
  status: AnnouncementStatus;
  createdAt: string;
}

/**
 * Filters active announcements relevant to a parent's linked children (institution-wide
 * or matching any child's classId) and sorts newest first.
 */
export function filterAnnouncementsForParent(
  announcements: AnnouncementDoc[],
  childClassIds: string[]
): AnnouncementDoc[] {
  const classSet = new Set(childClassIds.filter(Boolean));
  return announcements
    .filter(
      (a) =>
        a.status === "active" &&
        (a.audience === "all" || (a.audience === "class" && classSet.has(a.classId)))
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Filters announcements visible to a teacher (institution-wide, their assigned classes,
 * or announcements they created) and sorts newest first.
 */
export function filterAnnouncementsForTeacher(
  announcements: AnnouncementDoc[],
  teacherClassIds: string[],
  teacherUid: string
): AnnouncementDoc[] {
  const classSet = new Set(teacherClassIds.filter(Boolean));
  return announcements
    .filter(
      (a) =>
        a.audience === "all" ||
        a.createdBy === teacherUid ||
        (a.audience === "class" && classSet.has(a.classId))
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Counts active announcements created after the given ISO timestamp.
 */
export function countUnreadAnnouncements(
  announcements: AnnouncementDoc[],
  lastSeenIso: string | null
): number {
  const active = announcements.filter((a) => a.status === "active");
  if (!lastSeenIso) return active.length;
  return active.filter((a) => a.createdAt > lastSeenIso).length;
}
