export type SalahStatus = "all_five" | "partial" | "missed" | "not_checked";
export type DuaStatus = "memorized" | "learning" | "not_checked";
export type BehaviourRating = "exemplary" | "good" | "needs_guidance";

export interface TarbiyahRecordDoc {
  id: string;
  tenantId: string;
  classId: string;
  className: string;
  studentId: string;
  studentName: string;
  date: string;
  salahStatus: SalahStatus;
  prayersCompleted: number;
  duaTopic: string;
  duaStatus: DuaStatus;
  behaviour: BehaviourRating;
  behaviourNote: string;
  markedBy: string;
  markedByName: string;
  updatedAt: string;
}

export interface TarbiyahSummary {
  totalEntries: number;
  totalPrayersLogged: number;
  avgPrayersPerDay: number;
  duasMemorizedCount: number;
  exemplaryCount: number;
  goodCount: number;
  needsGuidanceCount: number;
  latestDuaTopic: string;
  latestEntry: TarbiyahRecordDoc | null;
}

/**
 * Deterministic daily Prayer/Dua/Behaviour document ID per student, class, and date.
 */
export function buildTarbiyahRecordId(
  tenantId: string,
  classId: string,
  studentId: string,
  date: string
): string {
  return `${tenantId}_${classId}_${studentId}_${date}`;
}

/**
 * Clamps daily prayers completed to integer 0..5.
 */
export function sanitizePrayersCount(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(5, Math.round(num));
}

/**
 * Aggregates Prayer, Dua, and Behaviour metrics across a student's records.
 */
export function computeTarbiyahSummary(
  records: TarbiyahRecordDoc[]
): TarbiyahSummary {
  if (records.length === 0) {
    return {
      totalEntries: 0,
      totalPrayersLogged: 0,
      avgPrayersPerDay: 0,
      duasMemorizedCount: 0,
      exemplaryCount: 0,
      goodCount: 0,
      needsGuidanceCount: 0,
      latestDuaTopic: "",
      latestEntry: null,
    };
  }

  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  let totalPrayersLogged = 0;
  let checkedPrayerDays = 0;
  let duasMemorizedCount = 0;
  let exemplaryCount = 0;
  let goodCount = 0;
  let needsGuidanceCount = 0;
  let latestDuaTopic = "";

  for (const r of sorted) {
    if (r.salahStatus !== "not_checked") {
      checkedPrayerDays++;
      totalPrayersLogged += sanitizePrayersCount(r.prayersCompleted);
    }
    if (r.duaStatus === "memorized") duasMemorizedCount++;
    if (r.behaviour === "exemplary") exemplaryCount++;
    else if (r.behaviour === "good") goodCount++;
    else needsGuidanceCount++;

    if (!latestDuaTopic && r.duaTopic.trim()) {
      latestDuaTopic = r.duaTopic.trim();
    }
  }

  const avgPrayersPerDay =
    checkedPrayerDays > 0
      ? Math.round((totalPrayersLogged / checkedPrayerDays) * 10) / 10
      : 0;

  return {
    totalEntries: sorted.length,
    totalPrayersLogged,
    avgPrayersPerDay,
    duasMemorizedCount,
    exemplaryCount,
    goodCount,
    needsGuidanceCount,
    latestDuaTopic,
    latestEntry: sorted[0],
  };
}
