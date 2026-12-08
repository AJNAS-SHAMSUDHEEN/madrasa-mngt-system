"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ShieldAlert,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  History,
} from "lucide-react";
import {
  AuditAction,
  AuditLogDoc,
  DpdpRequestDoc,
  fetchAllDpdpRequests,
  fetchAuditLogs,
  processDpdpRequest,
  updateStudentProfile,
} from "@/lib/firestore-service";

interface AdminSecurityClientProps {
  tenantId: string;
  userId: string;
}

const ACTION_LABELS: Record<AuditAction, string> = {
  fee_reversal: "Fee Reversal",
  pin_reset: "Parent PIN Reset",
  dpdp_consent: "DPDP Consent",
  dpdp_erasure: "DPDP Erasure",
};

export default function AdminSecurityClient({
  tenantId,
  userId,
}: AdminSecurityClientProps) {
  const [logs, setLogs] = useState<AuditLogDoc[]>([]);
  const [dpdpRequests, setDpdpRequests] = useState<DpdpRequestDoc[]>([]);
  const [actionFilter, setActionFilter] = useState<"all" | AuditAction>("all");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [logList, dpdpList] = await Promise.all([
        fetchAuditLogs(tenantId),
        fetchAllDpdpRequests(tenantId),
      ]);
      setLogs(logList);
      setDpdpRequests(dpdpList);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load security logs."
      );
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleProcessDpdp(
    req: DpdpRequestDoc,
    status: "completed" | "rejected"
  ) {
    setBusyId(req.id);
    setMessage("");
    setError("");
    try {
      await processDpdpRequest({
        requestId: req.id,
        status,
        adminUid: userId,
        notes:
          status === "completed"
            ? "Processed by Madrasa Admin; student profile deactivated."
            : "Rejected by Madrasa Admin.",
      });
      if (status === "completed" && req.requestType === "erasure") {
        await updateStudentProfile(req.studentId, { status: "inactive" }).catch(
          () => null
        );
      }
      setMessage(
        `Marked DPDP request for ${req.studentName} as ${status}.`
      );
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to process DPDP request."
      );
    } finally {
      setBusyId(null);
    }
  }

  const filteredLogs = useMemo(() => {
    if (actionFilter === "all") return logs;
    return logs.filter((l) => l.action === actionFilter);
  }, [logs, actionFilter]);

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
          <ShieldAlert className="h-6 w-6 text-brand-primary" />
          Security Audit Log &amp; DPDP Compliance
        </h1>
        <p className="text-sm text-slate-600">
          Immutable audit trail for fee reversals, parent PIN resets, and DPDP data requests.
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

      {/* DPDP Requests */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">
            DPDP Consent &amp; Erasure Requests ({dpdpRequests.length})
          </h2>
        </div>

        {dpdpRequests.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            No DPDP requests recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {dpdpRequests.map((req) => (
              <div
                key={req.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">
                      {req.studentName}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                      {req.requestType}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                        req.status === "granted" || req.status === "completed"
                          ? "bg-emerald-100 text-emerald-800"
                          : req.status === "rejected"
                          ? "bg-red-100 text-red-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {req.status === "pending" ? (
                        <Clock className="h-3 w-3" />
                      ) : req.status === "rejected" ? (
                        <XCircle className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {req.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Parent: {req.parentName} • {req.notes}
                  </p>
                </div>

                {req.requestType === "erasure" && req.status === "pending" && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleProcessDpdp(req, "completed")}
                      className="rounded-xl bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-50"
                    >
                      Complete Erasure
                    </button>
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleProcessDpdp(req, "rejected")}
                      className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Audit Log */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-brand-primary" />
            <h2 className="text-base font-bold text-slate-900">
              Audit Log ({filteredLogs.length})
            </h2>
          </div>

          <select
            value={actionFilter}
            onChange={(e) =>
              setActionFilter(e.target.value as "all" | AuditAction)
            }
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-brand-primary focus:outline-none"
          >
            <option value="all">All Actions</option>
            <option value="fee_reversal">Fee Reversals</option>
            <option value="pin_reset">Parent PIN Resets</option>
            <option value="dpdp_consent">DPDP Consent</option>
            <option value="dpdp_erasure">DPDP Erasure</option>
          </select>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No audit events recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Timestamp</th>
                  <th className="px-5 py-3">Action</th>
                  <th className="px-5 py-3">Actor</th>
                  <th className="px-5 py-3">Target</th>
                  <th className="px-5 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 text-xs font-mono text-slate-600 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString("en-IN")}
                    </td>
                    <td className="px-5 py-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
                        {ACTION_LABELS[log.action] || log.action}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-700">
                      <span className="font-semibold">{log.actorName}</span>{" "}
                      <span className="text-slate-500">({log.actorRole})</span>
                    </td>
                    <td className="px-5 py-3 text-xs font-semibold text-slate-900">
                      {log.targetLabel}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      {log.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
