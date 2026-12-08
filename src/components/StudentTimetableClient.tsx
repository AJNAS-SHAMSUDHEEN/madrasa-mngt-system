"use client";

import { useEffect, useMemo, useState } from "react";
import { Clock, Loader2 } from "lucide-react";
import {
  ChildPortalData,
  fetchClassTimetable,
  fetchParentChildrenPortal,
  TimetableSlotDoc,
  UserRole,
} from "@/lib/firestore-service";
import { groupSlotsByDay, WEEK_DAYS } from "@/lib/timetable-logic";

interface StudentTimetableClientProps {
  tenantId: string;
  uid: string;
  role: UserRole;
}

export default function StudentTimetableClient({
  tenantId,
  uid,
  role,
}: StudentTimetableClientProps) {
  const [children, setChildren] = useState<ChildPortalData[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [slots, setSlots] = useState<TimetableSlotDoc[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchParentChildrenPortal(tenantId, uid, role)
      .then(async (list) => {
        if (!active) return;
        setChildren(list);
        const classIds = Array.from(
          new Set(list.map((c) => c.profile.classId).filter(Boolean))
        );
        const timetable = await fetchClassTimetable(tenantId, classIds);
        if (active) setSlots(timetable);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tenantId, uid, role]);

  const current = children[selectedIdx] || null;
  const grouped = useMemo(() => {
    if (!current) return groupSlotsByDay([]);
    return groupSlotsByDay(
      slots.filter((s) => s.classId === current.profile.classId)
    );
  }, [slots, current]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-7 w-7 animate-spin text-brand-primary" />
      </div>
    );
  }

  if (!current) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        No linked student profile found.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Clock className="h-6 w-6 text-brand-primary" />
          Class Timetable
        </h1>
        <p className="text-sm text-slate-600">
          Weekly class schedule for {current.profile.name} (
          {current.classInfo?.name || "Unassigned"}).
        </p>
      </div>

      {children.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {children.map((c, idx) => (
            <button
              key={c.profile.id}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                selectedIdx === idx
                  ? "bg-brand-primary text-white border-brand-primary"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {c.profile.name} ({c.classInfo?.name || "Class"})
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {WEEK_DAYS.map((day) => {
          const daySlots = grouped[day.value];
          return (
            <div
              key={day.value}
              className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm"
            >
              <div className="border-b border-slate-100 bg-slate-50 px-4 py-2.5 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">{day.label}</h2>
                <span className="text-xs font-semibold text-slate-500">
                  {daySlots.length} class(es)
                </span>
              </div>
              {daySlots.length === 0 ? (
                <div className="p-4 text-xs text-slate-400">No classes</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {daySlots.map((slot) => (
                    <div key={slot.id} className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-brand-primary">
                          {slot.startTime}–{slot.endTime}
                        </span>
                        <span className="text-sm font-bold text-slate-900">
                          {slot.subject}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Usthad: {slot.teacherName}
                        {slot.room ? ` • ${slot.room}` : ""}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
