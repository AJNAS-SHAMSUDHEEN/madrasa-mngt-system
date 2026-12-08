"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  AlertCircle,
} from "lucide-react";
import {
  fetchAllTenantLeaveRequests,
  fetchClasses,
  fetchTeacherLeaveRequests,
  LeaveRequestDoc,
  reviewLeaveRequest,
  UserRole,
} from "@/lib/firestore-service";

interface TeacherLeaveClientProps {
  tenantId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
}

export default function TeacherLeaveClient({
  tenantId,
  userId,
  userName,
  userRole,
}: TeacherLeaveClientProps) {
  const isAdmin = userRole === "institution_admin";
  const [requests, setRequests] = useState<LeaveRequestDoc[]>([]);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (isAdmin) {
        const list = await fetchAllTenantLeaveRequests(tenantId);
        setRequests(list);
      } else {
        const classes = await fetchClasses(tenantId);
        const myClassIds = classes
          .filter((c) => c.teacherId === userId)
          .map((c) => c.id);
        const list = await fetchTeacherLeaveRequests(tenantId, myClassIds);
        setRequests(list);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load leave requests."
      );
    } finally {
      setLoading(false);
    }
  }, [tenantId, userId, isAdmin]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  async function handleReview(
    req: LeaveRequestDoc,
    status: "approved" | "rejected"
  ) {
    setBusyId(req.id);
    setMessage("");
    setError("");
    try {
      const excusedDays = await reviewLeaveRequest({
        request: req,
        status,
        reviewerUid: userId,
        reviewerName: userName,
        reviewNotes: notesById[req.id] || "",
      });
      setMessage(
        status === "approved"
          ? `Approved leave for ${req.studentName}. Marked ${excusedDays} day(s) as Excused in attendance.`
          : `Rejected leave request for ${req.studentName}.`
      );
      await loadRequests();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to review leave request."
      );
    } finally {
      setBusyId(null);
    }
  }

  const pendingCount = requests.filter((r) => r.status === "pending").length;
  const visible =
    filter === "pending"
      ? requests.filter((r) => r.status === "pending")
      : requests;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <CalendarCheck className="h-6 w-6 text-brand-primary" />
            Leave Approvals
          </h1>
          <p className="text-sm text-slate-600">
            Approving a leave request automatically marks those dates as{" "}
            <span className="font-semibold text-sky-700">Excused</span> in attendance.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter("pending")}
            className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold ${
              filter === "pending"
                ? "bg-brand-primary text-white border-brand-primary"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            Pending ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold ${
              filter === "all"
                ? "bg-brand-primary text-white border-brand-primary"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            All ({requests.length})
          </button>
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
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {filter === "pending"
            ? "No pending leave requests right now."
            : "No leave requests found."}
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((req) => {
            const isBusy = busyId === req.id;
            return (
              <div
                key={req.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                        {req.rollNumber}
                      </span>
                      <h2 className="text-base font-bold text-slate-900">
                        {req.studentName}
                      </h2>
                      <span className="text-xs text-slate-500">
                        • {req.className}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Parent: <span className="font-semibold">{req.parentName}</span> •{" "}
                      Dates:{" "}
                      <span className="font-mono font-semibold text-slate-800">
                        {req.fromDate}
                        {req.toDate !== req.fromDate ? ` to ${req.toDate}` : ""}
                      </span>
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                      req.status === "approved"
                        ? "bg-emerald-100 text-emerald-800"
                        : req.status === "rejected"
                        ? "bg-red-100 text-red-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {req.status === "approved" ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : req.status === "rejected" ? (
                      <XCircle className="h-3.5 w-3.5" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" />
                    )}
                    {req.status}
                  </span>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2.5 text-sm text-slate-700">
                  <span className="font-semibold text-slate-900">Reason: </span>
                  {req.reason}
                </div>

                {req.status === "pending" ? (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1">
                    <input
                      type="text"
                      value={notesById[req.id] || ""}
                      onChange={(e) =>
                        setNotesById((prev) => ({
                          ...prev,
                          [req.id]: e.target.value,
                        }))
                      }
                      placeholder="Optional teacher remarks..."
                      maxLength={500}
                      className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleReview(req, "approved")}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-xs font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        Approve (Excused)
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleReview(req, "rejected")}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-500">
                    Reviewed by{" "}
                    <span className="font-semibold">
                      {req.reviewedByName || "Teacher"}
                    </span>
                    {req.reviewNotes ? ` — "${req.reviewNotes}"` : ""}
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
