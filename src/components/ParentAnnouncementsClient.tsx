"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Megaphone,
  Loader2,
  Globe,
  Users,
  Bell,
} from "lucide-react";
import {
  AnnouncementDoc,
  AnnouncementPriority,
  fetchParentAnnouncements,
  fetchParentChildrenPortal,
  UserRole,
} from "@/lib/firestore-service";
import { countUnreadAnnouncements } from "@/lib/announcement-logic";

interface ParentAnnouncementsClientProps {
  tenantId: string;
  uid: string;
  role: UserRole;
}

const PRIORITY_BADGES: Record<AnnouncementPriority, string> = {
  normal: "bg-slate-100 text-slate-700",
  important: "bg-amber-100 text-amber-800",
  urgent: "bg-red-100 text-red-800",
};

export default function ParentAnnouncementsClient({
  tenantId,
  uid,
  role,
}: ParentAnnouncementsClientProps) {
  const [announcements, setAnnouncements] = useState<AnnouncementDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterPriority, setFilterPriority] = useState<"all" | "important_urgent">("all");
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    const storageKey = `madrasathi_notices_seen_${tenantId}_${uid}`;
    const prevSeen =
      typeof window !== "undefined" ? window.localStorage.getItem(storageKey) : null;

    fetchParentChildrenPortal(tenantId, uid, role)
      .then((children) => {
        const classIds = Array.from(
          new Set(children.map((c) => c.profile.classId).filter(Boolean))
        );
        return fetchParentAnnouncements(tenantId, classIds);
      })
      .then((list) => {
        if (!active) return;
        setAnnouncements(list);
        setUnreadCount(countUnreadAnnouncements(list, prevSeen));
        if (typeof window !== "undefined") {
          window.localStorage.setItem(storageKey, new Date().toISOString());
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tenantId, uid, role]);

  const visible = useMemo(() => {
    if (filterPriority === "all") return announcements;
    return announcements.filter(
      (a) => a.priority === "urgent" || a.priority === "important"
    );
  }, [announcements, filterPriority]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-7 w-7 animate-spin text-brand-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Megaphone className="h-6 w-6 text-brand-primary" />
            Madrasa Notices &amp; Announcements
          </h1>
          <p className="text-sm text-slate-600">
            Updates from your Madrasa Admin and class teachers.
          </p>
        </div>

        {unreadCount > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
            <Bell className="h-3.5 w-3.5" />
            {unreadCount} new notice(s)
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFilterPriority("all")}
          className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold ${
            filterPriority === "all"
              ? "bg-brand-primary text-white border-brand-primary"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          All Notices ({announcements.length})
        </button>
        <button
          type="button"
          onClick={() => setFilterPriority("important_urgent")}
          className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold ${
            filterPriority === "important_urgent"
              ? "bg-amber-600 text-white border-amber-600"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          Important &amp; Urgent
        </button>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No announcements right now.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-2"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                    PRIORITY_BADGES[item.priority]
                  }`}
                >
                  {item.priority}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  {item.audience === "all" ? (
                    <>
                      <Globe className="h-3 w-3" /> All Madrasa
                    </>
                  ) : (
                    <>
                      <Users className="h-3 w-3" /> {item.className || "Class Notice"}
                    </>
                  )}
                </span>
              </div>

              <h2 className="text-base font-bold text-slate-900">{item.title}</h2>
              <p className="text-sm text-slate-700 whitespace-pre-wrap">{item.body}</p>
              <div className="text-xs text-slate-500 pt-1">
                From <span className="font-semibold">{item.createdByName}</span> •{" "}
                {new Date(item.createdAt).toLocaleString("en-IN")}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
