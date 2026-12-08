"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Megaphone,
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Archive,
  RotateCcw,
  Users,
  Globe,
} from "lucide-react";
import {
  AnnouncementAudience,
  AnnouncementDoc,
  AnnouncementPriority,
  ClassDoc,
  createAnnouncement,
  fetchAllTenantAnnouncements,
  fetchClasses,
  fetchTeacherAnnouncements,
  updateAnnouncementStatus,
  UserRole,
} from "@/lib/firestore-service";

interface AnnouncementsManagerClientProps {
  tenantId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
}

const PRIORITY_BADGES: Record<AnnouncementPriority, string> = {
  normal: "bg-slate-100 text-slate-700",
  important: "bg-amber-100 text-amber-800",
  urgent: "bg-red-100 text-red-800",
};

export default function AnnouncementsManagerClient({
  tenantId,
  userId,
  userName,
  userRole,
}: AnnouncementsManagerClientProps) {
  const isAdmin = userRole === "institution_admin";
  const [classes, setClasses] = useState<ClassDoc[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState<AnnouncementAudience>(
    isAdmin ? "all" : "class"
  );
  const [classId, setClassId] = useState("");
  const [priority, setPriority] = useState<AnnouncementPriority>("normal");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const allClasses = await fetchClasses(tenantId);
      const visibleClasses = isAdmin
        ? allClasses
        : allClasses.filter((c) => c.teacherId === userId);
      setClasses(visibleClasses);
      if (visibleClasses.length > 0 && !classId) {
        setClassId(visibleClasses[0].id);
      }

      const list = isAdmin
        ? await fetchAllTenantAnnouncements(tenantId)
        : await fetchTeacherAnnouncements(
            tenantId,
            visibleClasses.map((c) => c.id)
          );
      setAnnouncements(list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load announcements."
      );
    } finally {
      setLoading(false);
    }
  }, [tenantId, userId, isAdmin, classId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");

    if (!title.trim() || !body.trim()) {
      setError("Title and message body are required.");
      return;
    }

    const effectiveAudience: AnnouncementAudience = isAdmin ? audience : "class";
    const selectedClass = classes.find((c) => c.id === classId);
    if (effectiveAudience === "class" && !selectedClass) {
      setError("Please select a class for this announcement.");
      return;
    }

    setSubmitting(true);
    try {
      await createAnnouncement({
        tenantId,
        title,
        body,
        audience: effectiveAudience,
        classId: effectiveAudience === "class" ? selectedClass!.id : "",
        className: effectiveAudience === "class" ? selectedClass!.name : "",
        priority,
        createdBy: userId,
        createdByName: userName,
        createdByRole: isAdmin ? "institution_admin" : "teacher",
      });
      setTitle("");
      setBody("");
      setPriority("normal");
      setMessage("Announcement published successfully.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to publish announcement."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleArchive(item: AnnouncementDoc) {
    setError("");
    try {
      const nextStatus = item.status === "active" ? "archived" : "active";
      await updateAnnouncementStatus(item.id, nextStatus);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update announcement."
      );
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Megaphone className="h-6 w-6 text-brand-primary" />
          Announcements &amp; Notices
        </h1>
        <p className="text-sm text-slate-600">
          {isAdmin
            ? "Send announcements to all parents or a specific class."
            : "Send announcements to parents in your assigned classes."}
        </p>
      </div>

      {/* Composer */}
      <form
        onSubmit={handlePublish}
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-sm"
      >
        <h2 className="text-base font-bold text-slate-900">New Announcement</h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {isAdmin ? (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Audience
              </label>
              <select
                value={audience}
                onChange={(e) =>
                  setAudience(e.target.value as AnnouncementAudience)
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
              >
                <option value="all">All Madrasa (Every Parent)</option>
                <option value="class">Specific Class</option>
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Audience
              </label>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                Assigned Class Only
              </div>
            </div>
          )}

          {(audience === "class" || !isAdmin) && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Class / Batch
              </label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
              >
                {classes.length === 0 ? (
                  <option value="">No classes available</option>
                ) : (
                  classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Priority
            </label>
            <select
              value={priority}
              onChange={(e) =>
                setPriority(e.target.value as AnnouncementPriority)
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
            >
              <option value="normal">Normal</option>
              <option value="important">Important</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Holiday Notice / Ramadan Schedule / Exam Dates"
            maxLength={160}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Message
          </label>
          <textarea
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write the notice details (English or Malayalam)..."
            maxLength={2000}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
          />
        </div>

        {message && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting || (!isAdmin && classes.length === 0)}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Publish Announcement
          </button>
        </div>
      </form>

      {/* List */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-slate-900">
          Published Notices ({announcements.length})
        </h2>

        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-12">
            <Loader2 className="h-6 w-6 animate-spin text-brand-primary" />
          </div>
        ) : announcements.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No announcements published yet.
          </div>
        ) : (
          announcements.map((item) => {
            const canManage = isAdmin || item.createdBy === userId;
            return (
              <div
                key={item.id}
                className={`rounded-2xl border p-5 space-y-2 ${
                  item.status === "archived"
                    ? "border-slate-200 bg-slate-50 opacity-75"
                    : "border-slate-200 bg-white shadow-sm"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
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
                            <Users className="h-3 w-3" /> {item.className || "Class"}
                          </>
                        )}
                      </span>
                      {item.status === "archived" && (
                        <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                          Archived
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-900">
                      {item.title}
                    </h3>
                  </div>

                  {canManage && (
                    <button
                      type="button"
                      onClick={() => handleToggleArchive(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      {item.status === "active" ? (
                        <>
                          <Archive className="h-3.5 w-3.5" /> Archive
                        </>
                      ) : (
                        <>
                          <RotateCcw className="h-3.5 w-3.5" /> Restore
                        </>
                      )}
                    </button>
                  )}
                </div>

                <p className="text-sm text-slate-700 whitespace-pre-wrap">
                  {item.body}
                </p>

                <div className="text-xs text-slate-500 pt-1">
                  Posted by <span className="font-semibold">{item.createdByName}</span>{" "}
                  • {new Date(item.createdAt).toLocaleString("en-IN")}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
