"use client";

import { useCallback, useEffect, useState } from "react";
import {
  HeartHandshake,
  Calendar,
  Loader2,
  Save,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import {
  BehaviourRating,
  ClassDoc,
  DuaStatus,
  fetchClasses,
  fetchTarbiyahRoster,
  SalahStatus,
  saveTarbiyahRoster,
  UserRole,
} from "@/lib/firestore-service";

interface TarbiyahDraft {
  hasExisting: boolean;
  salahStatus: SalahStatus;
  prayersCompleted: number;
  duaTopic: string;
  duaStatus: DuaStatus;
  behaviour: BehaviourRating;
  behaviourNote: string;
}

interface RosterStudent {
  studentId: string;
  rollNumber: string;
  name: string;
}

const SALAH_OPTIONS: Array<{ value: SalahStatus; label: string }> = [
  { value: "all_five", label: "All 5" },
  { value: "partial", label: "Partial" },
  { value: "missed", label: "Missed" },
  { value: "not_checked", label: "Not Checked" },
];

const DUA_OPTIONS: Array<{ value: DuaStatus; label: string }> = [
  { value: "memorized", label: "Memorized" },
  { value: "learning", label: "Learning" },
  { value: "not_checked", label: "Not Checked" },
];

const BEHAVIOUR_OPTIONS: Array<{
  value: BehaviourRating;
  label: string;
  activeClass: string;
}> = [
  {
    value: "exemplary",
    label: "Exemplary",
    activeClass: "bg-emerald-600 text-white border-emerald-600",
  },
  {
    value: "good",
    label: "Good",
    activeClass: "bg-sky-600 text-white border-sky-600",
  },
  {
    value: "needs_guidance",
    label: "Needs Guidance",
    activeClass: "bg-amber-500 text-white border-amber-500",
  },
];

interface TeacherTarbiyahClientProps {
  tenantId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
}

export default function TeacherTarbiyahClient({
  tenantId,
  userId,
  userName,
  userRole,
}: TeacherTarbiyahClientProps) {
  const [classes, setClasses] = useState<ClassDoc[]>([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [drafts, setDrafts] = useState<Record<string, TarbiyahDraft>>({});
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
        const rows = await fetchTarbiyahRoster(tenantId, classId, targetDate);
        setRoster(
          rows.map((r) => ({
            studentId: r.studentId,
            rollNumber: r.rollNumber,
            name: r.name,
          }))
        );
        const nextDrafts: Record<string, TarbiyahDraft> = {};
        for (const row of rows) {
          const rec = row.record;
          nextDrafts[row.studentId] = rec
            ? {
                hasExisting: true,
                salahStatus: rec.salahStatus,
                prayersCompleted: rec.prayersCompleted,
                duaTopic: rec.duaTopic,
                duaStatus: rec.duaStatus,
                behaviour: rec.behaviour,
                behaviourNote: rec.behaviourNote,
              }
            : {
                hasExisting: false,
                salahStatus: "not_checked",
                prayersCompleted: 0,
                duaTopic: "",
                duaStatus: "not_checked",
                behaviour: "good",
                behaviourNote: "",
              };
        }
        setDrafts(nextDrafts);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load Prayer & Behaviour roster."
        );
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

  function updateDraft(studentId: string, patch: Partial<TarbiyahDraft>) {
    setDrafts((prev) => ({
      ...prev,
      [studentId]: { ...prev[studentId], ...patch },
    }));
  }

  async function handleSave() {
    const activeClass = classes.find((c) => c.id === selectedClassId);
    if (!activeClass) return;

    const entries = roster
      .map((s) => {
        const d = drafts[s.studentId];
        if (!d) return null;
        const hasContent =
          d.hasExisting ||
          d.salahStatus !== "not_checked" ||
          d.duaStatus !== "not_checked" ||
          d.duaTopic.trim() !== "" ||
          d.behaviour !== "good" ||
          d.behaviourNote.trim() !== "";
        if (!hasContent) return null;
        return {
          studentId: s.studentId,
          studentName: s.name,
          salahStatus: d.salahStatus,
          prayersCompleted:
            d.salahStatus === "all_five"
              ? 5
              : d.salahStatus === "missed" || d.salahStatus === "not_checked"
              ? 0
              : d.prayersCompleted,
          duaTopic: d.duaTopic,
          duaStatus: d.duaStatus,
          behaviour: d.behaviour,
          behaviourNote: d.behaviourNote,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (entries.length === 0) {
      setError("Update Salah, Dua, or Behaviour for at least one student.");
      return;
    }

    setSaving(true);
    setMessage("");
    setError("");
    try {
      const count = await saveTarbiyahRoster({
        tenantId,
        classId: activeClass.id,
        className: activeClass.name,
        date,
        markedBy: userId,
        markedByName: userName,
        entries,
      });
      setMessage(`Saved Prayer & Behaviour log for ${count} student(s) on ${date}.`);
      await loadRoster(activeClass.id, date);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save log.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <HeartHandshake className="h-6 w-6 text-brand-primary" />
            Prayer, Dua &amp; Behaviour
          </h1>
          <p className="text-sm text-slate-600">
            Track daily Salah, Dua memorization, and student behaviour notes.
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
          Save Log
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-slate-200 bg-white p-4">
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
      ) : roster.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          No active students in this class.
        </div>
      ) : (
        <div className="space-y-4">
          {roster.map((student) => {
            const d = drafts[student.studentId];
            if (!d) return null;

            return (
              <div
                key={student.studentId}
                className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-700">
                      {student.rollNumber}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-slate-900">{student.name}</p>
                      <p className="text-xs text-slate-500">
                        {d.hasExisting ? "Saved for this date" : "Not logged yet"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {BEHAVIOUR_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          updateDraft(student.studentId, { behaviour: opt.value })
                        }
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                          d.behaviour === opt.value
                            ? opt.activeClass
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Salah (Prayer)
                    </label>
                    <select
                      value={d.salahStatus}
                      onChange={(e) => {
                        const val = e.target.value as SalahStatus;
                        updateDraft(student.studentId, {
                          salahStatus: val,
                          prayersCompleted:
                            val === "all_five"
                              ? 5
                              : val === "partial"
                              ? Math.max(1, d.prayersCompleted || 3)
                              : 0,
                        });
                      }}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
                    >
                      {SALAH_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Prayers (0–5)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="5"
                      disabled={d.salahStatus !== "partial"}
                      value={
                        d.salahStatus === "all_five"
                          ? 5
                          : d.salahStatus === "partial"
                          ? d.prayersCompleted
                          : 0
                      }
                      onChange={(e) =>
                        updateDraft(student.studentId, {
                          prayersCompleted: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 focus:border-brand-primary focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Dua Topic
                    </label>
                    <input
                      type="text"
                      value={d.duaTopic}
                      onChange={(e) =>
                        updateDraft(student.studentId, { duaTopic: e.target.value })
                      }
                      placeholder="e.g. Dua before eating"
                      maxLength={200}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Dua Status
                    </label>
                    <select
                      value={d.duaStatus}
                      onChange={(e) =>
                        updateDraft(student.studentId, {
                          duaStatus: e.target.value as DuaStatus,
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
                    >
                      {DUA_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <input
                  type="text"
                  value={d.behaviourNote}
                  onChange={(e) =>
                    updateDraft(student.studentId, { behaviourNote: e.target.value })
                  }
                  placeholder="Behaviour / Tarbiyah note for parents..."
                  maxLength={500}
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
