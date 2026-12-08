"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Calendar,
  Loader2,
  Save,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Users,
} from "lucide-react";
import {
  ClassDoc,
  fetchClasses,
  fetchHifzRoster,
  HifzQuality,
  HifzTrackType,
  saveHifzRoster,
  UserRole,
} from "@/lib/firestore-service";

interface HifzDraft {
  hasExisting: boolean;
  trackType: HifzTrackType;
  sabaq: string;
  sabqi: string;
  manzil: string;
  pages: string;
  quality: HifzQuality;
  remarks: string;
}

interface RosterStudent {
  studentId: string;
  rollNumber: string;
  name: string;
}

const TRACK_OPTIONS: Array<{ value: HifzTrackType; label: string }> = [
  { value: "hifz", label: "Hifz" },
  { value: "tilawah", label: "Tilawah" },
  { value: "both", label: "Both" },
];

const QUALITY_OPTIONS: Array<{
  value: HifzQuality;
  label: string;
  activeClass: string;
}> = [
  {
    value: "excellent",
    label: "Excellent",
    activeClass: "bg-emerald-600 text-white border-emerald-600",
  },
  {
    value: "good",
    label: "Good",
    activeClass: "bg-sky-600 text-white border-sky-600",
  },
  {
    value: "needs_practice",
    label: "Needs Practice",
    activeClass: "bg-amber-500 text-white border-amber-500",
  },
];

interface TeacherHifzClientProps {
  tenantId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
}

export default function TeacherHifzClient({
  tenantId,
  userId,
  userName,
  userRole,
}: TeacherHifzClientProps) {
  const [classes, setClasses] = useState<ClassDoc[]>([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [drafts, setDrafts] = useState<Record<string, HifzDraft>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchClasses(tenantId).then((all) => {
      const list =
        userRole === "teacher" ? all.filter((c) => c.teacherId === userId) : all;
      setClasses(list);
      if (list.length > 0) {
        setSelectedClassId(list[0].id);
      } else {
        setLoading(false);
      }
    });
  }, [tenantId, userId, userRole]);

  const loadRoster = useCallback(
    async (classId: string, targetDate: string) => {
      if (!classId) return;
      setLoading(true);
      setMessage("");
      setError("");
      try {
        const rows = await fetchHifzRoster(tenantId, classId, targetDate);
        setRoster(
          rows.map((r) => ({
            studentId: r.studentId,
            rollNumber: r.rollNumber,
            name: r.name,
          }))
        );

        const nextDrafts: Record<string, HifzDraft> = {};
        for (const row of rows) {
          const rec = row.record;
          nextDrafts[row.studentId] = rec
            ? {
                hasExisting: true,
                trackType: rec.trackType,
                sabaq: rec.sabaq,
                sabqi: rec.sabqi,
                manzil: rec.manzil,
                pages: rec.pages > 0 ? String(rec.pages) : "",
                quality: rec.quality,
                remarks: rec.remarks,
              }
            : {
                hasExisting: false,
                trackType: "hifz",
                sabaq: "",
                sabqi: "",
                manzil: "",
                pages: "",
                quality: "good",
                remarks: "",
              };
        }
        setDrafts(nextDrafts);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load Hifz roster.");
      } finally {
        setLoading(false);
      }
    },
    [tenantId]
  );

  useEffect(() => {
    if (selectedClassId) {
      loadRoster(selectedClassId, date);
    }
  }, [selectedClassId, date, loadRoster]);

  function updateDraft(studentId: string, patch: Partial<HifzDraft>) {
    setDrafts((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        ...patch,
      },
    }));
  }

  async function handleSave() {
    const activeClass = classes.find((c) => c.id === selectedClassId);
    if (!activeClass) return;

    const entries = roster
      .map((s) => {
        const d = drafts[s.studentId];
        if (!d) return null;
        const pagesNum = Number(d.pages) || 0;
        const hasContent =
          d.hasExisting ||
          d.sabaq.trim().length > 0 ||
          d.sabqi.trim().length > 0 ||
          d.manzil.trim().length > 0 ||
          d.remarks.trim().length > 0 ||
          pagesNum > 0;
        if (!hasContent) return null;
        return {
          studentId: s.studentId,
          studentName: s.name,
          trackType: d.trackType,
          sabaq: d.sabaq,
          sabqi: d.sabqi,
          manzil: d.manzil,
          pages: pagesNum,
          quality: d.quality,
          remarks: d.remarks,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (entries.length === 0) {
      setError("Enter Sabaq, Sabqi, Manzil, Pages, or Remarks for at least one student.");
      return;
    }

    setSaving(true);
    setMessage("");
    setError("");
    try {
      const count = await saveHifzRoster({
        tenantId,
        classId: activeClass.id,
        className: activeClass.name,
        date,
        markedBy: userId,
        markedByName: userName,
        entries,
      });
      setMessage(`Saved Hifz / Tilawah log for ${count} student(s) on ${date}.`);
      await loadRoster(activeClass.id, date);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save Hifz log.");
    } finally {
      setSaving(false);
    }
  }

  const filledCount = roster.filter((s) => {
    const d = drafts[s.studentId];
    if (!d) return false;
    return (
      d.hasExisting ||
      d.sabaq.trim() !== "" ||
      d.sabqi.trim() !== "" ||
      d.manzil.trim() !== "" ||
      (Number(d.pages) || 0) > 0
    );
  }).length;

  const totalPagesToday =
    Math.round(
      roster.reduce((sum, s) => {
        const val = Number(drafts[s.studentId]?.pages || 0);
        return sum + (Number.isFinite(val) && val > 0 ? val : 0);
      }, 0) * 10
    ) / 10;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-brand-primary" />
            Hifz &amp; Tilawah Log
          </h1>
          <p className="text-sm text-slate-600">
            Record daily Sabaq, Sabqi, Manzil, pages, and recitation quality for your class.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving || loading || roster.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save Hifz Log
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 rounded-2xl border border-slate-200 bg-white p-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
            Class / Batch
          </label>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.schedule})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
            Date
          </label>
          <div className="relative">
            <Calendar className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
            />
          </div>
        </div>

        <div className="rounded-xl bg-emerald-50 border border-emerald-100 px-4 py-2.5 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-brand-primary">Students Logged</p>
            <p className="text-lg font-bold text-emerald-900">
              {filledCount} / {roster.length}
            </p>
          </div>
          <Users className="h-5 w-5 text-emerald-600" />
        </div>

        <div className="rounded-xl bg-sky-50 border border-sky-100 px-4 py-2.5 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-sky-700">Total Pages Today</p>
            <p className="text-lg font-bold text-sky-900">{totalPagesToday}</p>
          </div>
          <Sparkles className="h-5 w-5 text-sky-600" />
        </div>
      </div>

      {message && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16">
          <Loader2 className="h-6 w-6 animate-spin text-brand-primary" />
        </div>
      ) : classes.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          No classes assigned to you yet. Ask your Madrasa Admin to assign a class.
        </div>
      ) : roster.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          No active students enrolled in this class yet.
        </div>
      ) : (
        <div className="space-y-4">
          {roster.map((student) => {
            const draft = drafts[student.studentId];
            if (!draft) return null;

            return (
              <div
                key={student.studentId}
                className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-700">
                      {student.rollNumber}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-slate-900">{student.name}</p>
                      <p className="text-xs text-slate-500">
                        {draft.hasExisting ? "Saved for this date" : "Not logged yet"}
                      </p>
                    </div>
                  </div>

                  {/* Track type */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {TRACK_OPTIONS.map((opt) => {
                      const active = draft.trackType === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            updateDraft(student.studentId, { trackType: opt.value })
                          }
                          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                            active
                              ? "bg-slate-900 text-white border-slate-900"
                              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Sabaq (New Lesson)
                    </label>
                    <input
                      type="text"
                      value={draft.sabaq}
                      onChange={(e) =>
                        updateDraft(student.studentId, { sabaq: e.target.value })
                      }
                      placeholder="e.g. Surah Mulk 1-10"
                      maxLength={200}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Sabqi (Recent Revision)
                    </label>
                    <input
                      type="text"
                      value={draft.sabqi}
                      onChange={(e) =>
                        updateDraft(student.studentId, { sabqi: e.target.value })
                      }
                      placeholder="e.g. Juz 29 p.1-4"
                      maxLength={200}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Manzil (Old Revision)
                    </label>
                    <input
                      type="text"
                      value={draft.manzil}
                      onChange={(e) =>
                        updateDraft(student.studentId, { manzil: e.target.value })
                      }
                      placeholder="e.g. Juz 30"
                      maxLength={200}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Pages
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="604"
                      step="0.5"
                      value={draft.pages}
                      onChange={(e) =>
                        updateDraft(student.studentId, { pages: e.target.value })
                      }
                      placeholder="e.g. 1.5"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {QUALITY_OPTIONS.map((q) => {
                      const active = draft.quality === q.value;
                      return (
                        <button
                          key={q.value}
                          type="button"
                          onClick={() =>
                            updateDraft(student.studentId, { quality: q.value })
                          }
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                            active
                              ? q.activeClass
                              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          {q.label}
                        </button>
                      );
                    })}
                  </div>

                  <input
                    type="text"
                    value={draft.remarks}
                    onChange={(e) =>
                      updateDraft(student.studentId, { remarks: e.target.value })
                    }
                    placeholder="Usthad remarks / Tajweed notes..."
                    maxLength={500}
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
