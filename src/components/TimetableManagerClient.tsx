"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Clock,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Users,
  User,
} from "lucide-react";
import {
  AppUser,
  ClassDoc,
  createTimetableSlot,
  DayOfWeek,
  deleteTimetableSlot,
  fetchAllTenantTimetable,
  fetchClasses,
  fetchTeacherTimetable,
  fetchTenantTeachers,
  TimetableSlotDoc,
  UserRole,
} from "@/lib/firestore-service";
import {
  findTimeConflict,
  groupSlotsByDay,
  WEEK_DAYS,
} from "@/lib/timetable-logic";

interface TimetableManagerClientProps {
  tenantId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
}

export default function TimetableManagerClient({
  tenantId,
  userId,
  userName,
  userRole,
}: TimetableManagerClientProps) {
  const isAdmin = userRole === "institution_admin";
  const [classes, setClasses] = useState<ClassDoc[]>([]);
  const [teachers, setTeachers] = useState<AppUser[]>([]);
  const [slots, setSlots] = useState<TimetableSlotDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [viewMode, setViewMode] = useState<"class" | "teacher">(
    isAdmin ? "class" : "teacher"
  );
  const [filterClassId, setFilterClassId] = useState("all");
  const [filterTeacherId, setFilterTeacherId] = useState(
    isAdmin ? "all" : userId
  );

  const [formClassId, setFormClassId] = useState("");
  const [formTeacherId, setFormTeacherId] = useState(userId);
  const [dayOfWeek, setDayOfWeek] = useState<DayOfWeek>("mon");
  const [startTime, setStartTime] = useState("07:00");
  const [endTime, setEndTime] = useState("07:45");
  const [subject, setSubject] = useState("");
  const [room, setRoom] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const allClasses = await fetchClasses(tenantId);
      const editableClasses = isAdmin
        ? allClasses
        : allClasses.filter((c) => c.teacherId === userId);
      setClasses(editableClasses);
      if (editableClasses.length > 0 && !formClassId) {
        setFormClassId(editableClasses[0].id);
      }

      if (isAdmin) {
        const [teacherList, allSlots] = await Promise.all([
          fetchTenantTeachers(tenantId),
          fetchAllTenantTimetable(tenantId),
        ]);
        setTeachers(teacherList);
        setSlots(allSlots);
      } else {
        const mySlots = await fetchTeacherTimetable(
          tenantId,
          userId,
          editableClasses.map((c) => c.id)
        );
        setSlots(mySlots);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load timetable."
      );
    } finally {
      setLoading(false);
    }
  }, [tenantId, userId, isAdmin, formClassId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAddSlot(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");

    const cls = classes.find((c) => c.id === formClassId);
    if (!cls) {
      setError("Please select a class.");
      return;
    }

    const teacherObj = isAdmin
      ? teachers.find((t) => t.uid === formTeacherId)
      : null;
    const effectiveTeacherId = isAdmin ? formTeacherId || cls.teacherId : userId;
    const effectiveTeacherName = isAdmin
      ? teacherObj?.name || cls.teacherName
      : userName;

    const conflict = findTimeConflict(slots, {
      classId: cls.id,
      teacherId: effectiveTeacherId,
      dayOfWeek,
      startTime,
      endTime,
    });
    if (conflict) {
      setError(
        `Time conflict with "${conflict.subject}" (${conflict.className}, ${conflict.startTime}–${conflict.endTime}).`
      );
      return;
    }

    setSaving(true);
    try {
      await createTimetableSlot({
        tenantId,
        classId: cls.id,
        className: cls.name,
        teacherId: effectiveTeacherId,
        teacherName: effectiveTeacherName,
        dayOfWeek,
        startTime,
        endTime,
        subject,
        room,
      });
      setSubject("");
      setRoom("");
      setMessage("Timetable slot added.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to add timetable slot."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(slot: TimetableSlotDoc) {
    setError("");
    setMessage("");
    try {
      await deleteTimetableSlot(slot.id);
      setMessage(`Removed "${slot.subject}" (${slot.startTime}–${slot.endTime}).`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete slot.");
    }
  }

  const filteredSlots = useMemo(() => {
    if (viewMode === "class") {
      return filterClassId === "all"
        ? slots
        : slots.filter((s) => s.classId === filterClassId);
    }
    return filterTeacherId === "all"
      ? slots
      : slots.filter((s) => s.teacherId === filterTeacherId);
  }, [slots, viewMode, filterClassId, filterTeacherId]);

  const grouped = useMemo(() => groupSlotsByDay(filteredSlots), [filteredSlots]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Clock className="h-6 w-6 text-brand-primary" />
            Weekly Timetable
          </h1>
          <p className="text-sm text-slate-600">
            {isAdmin
              ? "Manage class-wise and teacher-wise weekly schedules."
              : "View your weekly teaching schedule and manage your assigned classes."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode("class")}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold ${
              viewMode === "class"
                ? "bg-brand-primary text-white border-brand-primary"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Users className="h-3.5 w-3.5" /> Class-wise
          </button>
          <button
            type="button"
            onClick={() => setViewMode("teacher")}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold ${
              viewMode === "teacher"
                ? "bg-brand-primary text-white border-brand-primary"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <User className="h-3.5 w-3.5" /> Teacher-wise
          </button>
        </div>
      </div>

      {/* Add Slot Form */}
      {classes.length > 0 && (
        <form
          onSubmit={handleAddSlot}
          className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-sm"
        >
          <h2 className="text-base font-bold text-slate-900">Add Schedule Slot</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Class / Batch
              </label>
              <select
                value={formClassId}
                onChange={(e) => setFormClassId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {isAdmin && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Teacher
                </label>
                <select
                  value={formTeacherId}
                  onChange={(e) => setFormTeacherId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
                >
                  {teachers.map((t) => (
                    <option key={t.uid} value={t.uid}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Day of Week
              </label>
              <select
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(e.target.value as DayOfWeek)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
              >
                {WEEK_DAYS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Quran & Tajweed"
                maxLength={120}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Start Time
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                End Time
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Room (Optional)
              </label>
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="e.g. Hall 1"
                maxLength={60}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Add Slot
            </button>
          </div>
        </form>
      )}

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

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        {viewMode === "class" ? (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Filter Class:</span>
            <select
              value={filterClassId}
              onChange={(e) => setFilterClassId(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
            >
              <option value="all">All Classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        ) : (
          isAdmin && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">
                Filter Teacher:
              </span>
              <select
                value={filterTeacherId}
                onChange={(e) => setFilterTeacherId(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
              >
                <option value="all">All Teachers</option>
                {teachers.map((t) => (
                  <option key={t.uid} value={t.uid}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          )
        )}
      </div>

      {/* Weekly Schedule */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16">
          <Loader2 className="h-6 w-6 animate-spin text-brand-primary" />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {WEEK_DAYS.map((day) => {
            const daySlots = grouped[day.value];
            return (
              <div
                key={day.value}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm"
              >
                <div className="border-b border-slate-100 bg-slate-50 px-4 py-2.5 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">{day.label}</h3>
                  <span className="text-xs font-semibold text-slate-500">
                    {daySlots.length} slot(s)
                  </span>
                </div>

                {daySlots.length === 0 ? (
                  <div className="p-4 text-xs text-slate-400">No classes scheduled</div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {daySlots.map((slot) => (
                      <div
                        key={slot.id}
                        className="px-4 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-brand-primary">
                              {slot.startTime}–{slot.endTime}
                            </span>
                            <span className="text-sm font-bold text-slate-900 truncate">
                              {slot.subject}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {slot.className} • {slot.teacherName}
                            {slot.room ? ` • ${slot.room}` : ""}
                          </div>
                        </div>

                        {(isAdmin ||
                          classes.some((c) => c.id === slot.classId)) && (
                          <button
                            type="button"
                            onClick={() => handleDelete(slot)}
                            title="Delete slot"
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
