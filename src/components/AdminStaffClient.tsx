"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  UserCog,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import { firebaseAuth } from "@/lib/firebase";
import {
  AppUser,
  ClassDoc,
  fetchAllStaffLeaveRequests,
  fetchAllTenantStaff,
  fetchClasses,
  reassignClassTeacher,
  reviewStaffLeaveRequest,
  StaffLeaveRequestDoc,
} from "@/lib/firestore-service";
import {
  computeStaffWorkload,
  countStaffLeaveSummary,
} from "@/lib/staff-logic";

interface AdminStaffClientProps {
  tenantId: string;
  userId: string;
  userName: string;
}

export default function AdminStaffClient({
  tenantId,
  userId,
  userName,
}: AdminStaffClientProps) {
  const [staff, setStaff] = useState<AppUser[]>([]);
  const [classes, setClasses] = useState<ClassDoc[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<StaffLeaveRequestDoc[]>([]);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [staffList, classList, leaveList] = await Promise.all([
        fetchAllTenantStaff(tenantId),
        fetchClasses(tenantId),
        fetchAllStaffLeaveRequests(tenantId),
      ]);
      setStaff(staffList);
      setClasses(classList);
      setLeaveRequests(leaveList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load staff data.");
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const workload = useMemo(
    () => computeStaffWorkload(staff, classes),
    [staff, classes]
  );
  const leaveSummary = useMemo(
    () => countStaffLeaveSummary(leaveRequests),
    [leaveRequests]
  );

  async function handleToggleUserStatus(
    targetUid: string,
    currentStatus: "active" | "suspended"
  ) {
    setBusyId(targetUid);
    setMessage("");
    setError("");
    try {
      const idToken = await firebaseAuth.currentUser?.getIdToken();
      if (!idToken) throw new Error("Not authenticated.");
      const nextStatus = currentStatus === "active" ? "suspended" : "active";
      const res = await fetch("/api/admin/set-user-status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ targetUid, status: nextStatus }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || "Failed to update staff status.");
      }
      setMessage(`Updated staff account status to ${nextStatus}.`);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update staff status."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleReassignClass(classId: string, newTeacherId: string) {
    const teacher = staff.find((s) => s.uid === newTeacherId);
    if (!teacher) return;
    setBusyId(classId);
    setMessage("");
    setError("");
    try {
      await reassignClassTeacher(classId, teacher.uid, teacher.name);
      setMessage(`Reassigned class to ${teacher.name}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reassign class.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleReviewLeave(
    req: StaffLeaveRequestDoc,
    status: "approved" | "rejected"
  ) {
    setBusyId(req.id);
    setMessage("");
    setError("");
    try {
      await reviewStaffLeaveRequest({
        requestId: req.id,
        status,
        reviewerUid: userId,
        reviewerName: userName,
        reviewNotes: notesById[req.id] || "",
      });
      setMessage(
        `${status === "approved" ? "Approved" : "Rejected"} leave for ${req.teacherName}.`
      );
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to review leave request."
      );
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-7 w-7 animate-spin text-brand-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <UserCog className="h-6 w-6 text-brand-primary" />
          Staff Management
        </h1>
        <p className="text-sm text-slate-600">
          Manage teachers, class assignments, account status, and staff leave requests.
        </p>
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

      {/* Staff Directory */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            Staff Directory ({workload.length})
          </h2>
        </div>
        <div className="divide-y divide-slate-100">
          {workload.map((member) => {
            const isSelf = member.uid === userId;
            return (
              <div
                key={member.uid}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{member.name}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                      {member.role === "institution_admin" ? "Admin" : "Teacher"}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        member.status === "active"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {member.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {member.email}
                    {member.phone ? ` • ${member.phone}` : ""} •{" "}
                    <span className="font-semibold text-slate-700">
                      {member.assignedClassCount} assigned class(es)
                    </span>
                  </p>
                </div>

                {!isSelf && (
                  <button
                    type="button"
                    disabled={busyId === member.uid}
                    onClick={() =>
                      handleToggleUserStatus(member.uid, member.status)
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                      member.status === "active"
                        ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    } disabled:opacity-50`}
                  >
                    {member.status === "active" ? (
                      <>
                        <ShieldAlert className="h-3.5 w-3.5" /> Suspend
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-3.5 w-3.5" /> Activate
                      </>
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Class Assignments */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4 flex items-center gap-2">
          <Users className="h-4 w-4 text-brand-primary" />
          <h2 className="text-base font-bold text-slate-900">
            Class Teacher Assignments ({classes.length})
          </h2>
        </div>
        {classes.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No classes created yet.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {classes.map((cls) => (
              <div
                key={cls.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div>
                  <p className="font-bold text-sm text-slate-900">{cls.name}</p>
                  <p className="text-xs text-slate-500">{cls.schedule}</p>
                </div>
                <select
                  value={cls.teacherId}
                  disabled={busyId === cls.id}
                  onChange={(e) => handleReassignClass(cls.id, e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
                >
                  {staff
                    .filter((s) => s.status !== "suspended")
                    .map((s) => (
                      <option key={s.uid} value={s.uid}>
                        {s.name} ({s.role === "institution_admin" ? "Admin" : "Teacher"})
                      </option>
                    ))}
                </select>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Teacher Leave Queue */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            Teacher Leave Requests ({leaveSummary.pending} pending)
          </h2>
        </div>
        {leaveRequests.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            No teacher leave requests submitted yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {leaveRequests.map((req) => (
              <div key={req.id} className="p-4 sm:px-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900">
                      {req.teacherName}
                    </span>{" "}
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                      {req.leaveType}
                    </span>
                    <div className="font-mono text-xs text-slate-600 mt-0.5">
                      {req.fromDate}
                      {req.toDate !== req.fromDate ? ` → ${req.toDate}` : ""}
                    </div>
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

                <p className="text-sm text-slate-700">{req.reason}</p>

                {req.status === "pending" ? (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <input
                      type="text"
                      value={notesById[req.id] || ""}
                      onChange={(e) =>
                        setNotesById((prev) => ({
                          ...prev,
                          [req.id]: e.target.value,
                        }))
                      }
                      placeholder="Optional admin notes..."
                      maxLength={500}
                      className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => handleReviewLeave(req, "approved")}
                        className="rounded-xl bg-brand-primary px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-50"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => handleReviewLeave(req, "rejected")}
                        className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ) : (
                  req.reviewNotes && (
                    <p className="text-xs text-slate-500">
                      Admin Note: {req.reviewNotes}
                    </p>
                  )
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
