export type HifzTrackType = "hifz" | "tilawah" | "both";
export type HifzQuality = "excellent" | "good" | "needs_practice";

export interface HifzRecordDoc {
  id: string;
  tenantId: string;
  classId: string;
  className: string;
  studentId: string;
  studentName: string;
  date: string;
  trackType: HifzTrackType;
  sabaq: string;
  sabqi: string;
  manzil: string;
  pages: number;
  quality: HifzQuality;
  remarks: string;
  markedBy: string;
  markedByName: string;
  updatedAt: string;
}

export interface HifzProgressSummary {
  totalEntries: number;
  totalPages: number;
  excellentCount: number;
  goodCount: number;
  needsPracticeCount: number;
  latestEntry: HifzRecordDoc | null;
  latestSabaq: string;
  latestSabqi: string;
  latestManzil: string;
}

/**
 * Deterministic daily Hifz/Tilawah document ID per student, class, and date.
 */
export function buildHifzRecordId(
  tenantId: string,
  classId: string,
  studentId: string,
  date: string
): string {
  return `${tenantId}_${classId}_${studentId}_${date}`;
}

/**
 * Clamps pages read/memorized to [0, 604] with up to 1 decimal place.
 */
export function sanitizeHifzPages(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  const clamped = Math.min(num, 604);
  return Math.round(clamped * 10) / 10;
}

/**
 * Aggregates Hifz / Tilawah progress metrics across a student's records.
 */
export function computeHifzSummary(
  records: HifzRecordDoc[]
): HifzProgressSummary {
  if (records.length === 0) {
    return {
      totalEntries: 0,
      totalPages: 0,
      excellentCount: 0,
      goodCount: 0,
      needsPracticeCount: 0,
      latestEntry: null,
      latestSabaq: "",
      latestSabqi: "",
      latestManzil: "",
    };
  }

  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  let totalPages = 0;
  let excellentCount = 0;
  let goodCount = 0;
  let needsPracticeCount = 0;
  let latestSabaq = "";
  let latestSabqi = "";
  let latestManzil = "";

  for (const r of sorted) {
    totalPages += sanitizeHifzPages(r.pages);
    if (r.quality === "excellent") excellentCount++;
    else if (r.quality === "good") goodCount++;
    else needsPracticeCount++;

    if (!latestSabaq && r.sabaq.trim()) latestSabaq = r.sabaq.trim();
    if (!latestSabqi && r.sabqi.trim()) latestSabqi = r.sabqi.trim();
    if (!latestManzil && r.manzil.trim()) latestManzil = r.manzil.trim();
  }

  return {
    totalEntries: sorted.length,
    totalPages: Math.round(totalPages * 10) / 10,
    excellentCount,
    goodCount,
    needsPracticeCount,
    latestEntry: sorted[0],
    latestSabaq,
    latestSabqi,
    latestManzil,
  };
}
