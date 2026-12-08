"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarCheck,
  Send,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
} from "lucide-react";
import {
  ChildPortalData,
  fetchParentChildrenPortal,
  fetchParentLeaveRequests,
  LeaveRequestDoc,
  submitLeaveRequest,
  UserRole,
} from "@/lib/firestore-service";

interface ParentLeaveClientProps {
  tenantId: string;
  uid: string;
  role: UserRole;
  userName: string;
}

export default function ParentLeaveClient({
  tenantId,
  uid,
  role,
  userName,
}: ParentLeaveClientProps) {
  const [children, setChildren] = useState<ChildPortalData[]>([]);
  const [requests, setRequests] = useState<LeaveRequestDoc[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [fromDate, setFromDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [toDate, setToDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [childList, leaveList] = await Promise.all([
        fetchParentChildrenPortal(tenantId, uid, role),
        fetchParentLeaveRequests(tenantId, uid),
      ]);
      setChildren(childList);
      if (childList.length > 0 && !selectedStudentId) {
        setSelectedStudentId(childList[0].profile.id);
      }
      setRequests(leaveList);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load leave requests."
      );
    } finally {
      setLoading(false);
    }
  }, [tenantId, uid, role, selectedStudentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");

    const child = children.find((c) => c.profile.id === selectedStudentId);
    if (!child) {
      setError("Please select a student.");
      return;
    }
    if (!child.profile.classId) {
      setError("This student is not assigned to a class yet.");
      return;
    }

    setSubmitting(true);
    try {
      await submitLeaveRequest({
        tenantId,
        studentId: child.profile.id,
        studentName: child.profile.name,
        rollNumber: child.profile.rollNumber,
        classId: child.profile.classId,
        className: child.classInfo?.name || "Class",
        parentUid: uid,
        parentName: userName,
        fromDate,
        toDate,
        reason,
      });
      setReason("");
      setMessage(`Leave request submitted for ${child.profile.name}.`);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to submit leave request."
      );
    } finally {
      setSubmitting(false);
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
          <CalendarCheck className="h-6 w-6 text-brand-primary" />
          Apply for Leave
        </h1>
        <p className="text-sm text-slate-600">
          Submit a leave request for your child. Approved leaves are automatically marked as Excused.
        </p>
      </div>

      {role === "parent" && children.length > 0 && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-sm"
        >
          <h2 className="text-base font-bold text-slate-900">New Leave Request</h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Child
              </label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
              >
                {children.map((c) => (
                  <option key={c.profile.id} value={c.profile.id}>
                    {c.profile.name} ({c.classInfo?.name || "Unassigned"})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                From Date
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setFromDate(val);
                  if (toDate < val) setToDate(val);
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                To Date
              </label>
              <input
                type="date"
                min={fromDate}
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Reason
            </label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Fever / Family trip / Medical appointment"
              maxLength={500}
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
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Submit Leave Request
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        <h2 className="text-base font-bold text-slate-900">
          Leave History ({requests.length})
        </h2>

        {requests.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No leave requests submitted yet.
          </div>
        ) : (
          requests.map((req) => (
            <div
              key={req.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-900">
                    {req.studentName}
                  </span>{" "}
                  <span className="text-xs text-slate-500">({req.className})</span>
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

              {req.reviewNotes && (
                <p className="text-xs text-slate-500">
                  Teacher Note: <span className="font-medium">{req.reviewNotes}</span>
                </p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
