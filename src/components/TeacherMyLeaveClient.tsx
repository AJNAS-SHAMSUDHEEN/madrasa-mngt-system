"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Briefcase,
  Send,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
} from "lucide-react";
import {
  fetchMyStaffLeaveRequests,
  StaffLeaveRequestDoc,
  StaffLeaveType,
  submitStaffLeaveRequest,
} from "@/lib/firestore-service";

interface TeacherMyLeaveClientProps {
  tenantId: string;
  userId: string;
  userName: string;
}

export default function TeacherMyLeaveClient({
  tenantId,
  userId,
  userName,
}: TeacherMyLeaveClientProps) {
  const [requests, setRequests] = useState<StaffLeaveRequestDoc[]>([]);
  const [leaveType, setLeaveType] = useState<StaffLeaveType>("casual");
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
      const list = await fetchMyStaffLeaveRequests(tenantId, userId);
      setRequests(list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load your leave requests."
      );
    } finally {
      setLoading(false);
    }
  }, [tenantId, userId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");
    setSubmitting(true);
    try {
      await submitStaffLeaveRequest({
        tenantId,
        teacherId: userId,
        teacherName: userName,
        fromDate,
        toDate,
        leaveType,
        reason,
      });
      setReason("");
      setMessage("Leave request sent to Madrasa Admin.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to submit leave request."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Briefcase className="h-6 w-6 text-brand-primary" />
          My Staff Leave
        </h1>
        <p className="text-sm text-slate-600">
          Apply for teacher leave and track approval status from your Madrasa Admin.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-sm"
      >
        <h2 className="text-base font-bold text-slate-900">Request Leave</h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Leave Type
            </label>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value as StaffLeaveType)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
            >
              <option value="casual">Casual</option>
              <option value="sick">Sick</option>
              <option value="emergency">Emergency</option>
              <option value="other">Other</option>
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
                const v = e.target.value;
                setFromDate(v);
                if (toDate < v) setToDate(v);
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
            placeholder="Reason for leave..."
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
            Submit Request
          </button>
        </div>
      </form>

      <div className="space-y-3">
        <h2 className="text-base font-bold text-slate-900">
          My Leave History ({requests.length})
        </h2>
        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-12">
            <Loader2 className="h-6 w-6 animate-spin text-brand-primary" />
          </div>
        ) : requests.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No leave requests submitted yet.
          </div>
        ) : (
          requests.map((req) => (
            <div
              key={req.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                    {req.leaveType}
                  </span>
                  <div className="font-mono text-xs text-slate-600 mt-1">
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
                  Admin Note: <span className="font-medium">{req.reviewNotes}</span>
                </p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
