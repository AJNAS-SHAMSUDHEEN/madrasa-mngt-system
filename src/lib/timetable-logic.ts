export type DayOfWeek = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export interface TimetableSlotDoc {
  id: string;
  tenantId: string;
  classId: string;
  className: string;
  teacherId: string;
  teacherName: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  subject: string;
  room: string;
  createdAt: string;
}

export const WEEK_DAYS: Array<{ value: DayOfWeek; label: string; short: string }> = [
  { value: "mon", label: "Monday", short: "Mon" },
  { value: "tue", label: "Tuesday", short: "Tue" },
  { value: "wed", label: "Wednesday", short: "Wed" },
  { value: "thu", label: "Thursday", short: "Thu" },
  { value: "fri", label: "Friday", short: "Fri" },
  { value: "sat", label: "Saturday", short: "Sat" },
  { value: "sun", label: "Sunday", short: "Sun" },
];

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Validates HH:MM 24-hour times and checks that endTime is strictly after startTime.
 */
export function isValidTimeRange(startTime: string, endTime: string): boolean {
  if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime)) return false;
  return startTime < endTime;
}

/**
 * Checks whether a candidate timetable slot overlaps with any existing slot
 * for the same class OR the same teacher on the same day of week.
 */
export function findTimeConflict(
  existingSlots: TimetableSlotDoc[],
  candidate: {
    id?: string;
    classId: string;
    teacherId: string;
    dayOfWeek: DayOfWeek;
    startTime: string;
    endTime: string;
  }
): TimetableSlotDoc | null {
  for (const slot of existingSlots) {
    if (candidate.id && slot.id === candidate.id) continue;
    if (slot.dayOfWeek !== candidate.dayOfWeek) continue;
    const sameClass = slot.classId === candidate.classId;
    const sameTeacher = slot.teacherId === candidate.teacherId;
    if (!sameClass && !sameTeacher) continue;

    if (slot.startTime < candidate.endTime && candidate.startTime < slot.endTime) {
      return slot;
    }
  }
  return null;
}

/**
 * Groups timetable slots by dayOfWeek and sorts each day's slots by startTime ascending.
 */
export function groupSlotsByDay(
  slots: TimetableSlotDoc[]
): Record<DayOfWeek, TimetableSlotDoc[]> {
  const grouped: Record<DayOfWeek, TimetableSlotDoc[]> = {
    mon: [],
    tue: [],
    wed: [],
    thu: [],
    fri: [],
    sat: [],
    sun: [],
  };

  for (const s of slots) {
    if (grouped[s.dayOfWeek]) {
      grouped[s.dayOfWeek].push(s);
    }
  }

  for (const day of WEEK_DAYS) {
    grouped[day.value].sort((a, b) => a.startTime.localeCompare(b.startTime));
  }

  return grouped;
}
