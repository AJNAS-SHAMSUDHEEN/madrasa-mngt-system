"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ShieldCheck,
  Download,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
} from "lucide-react";
import {
  ChildPortalData,
  DpdpRequestDoc,
  fetchParentChildrenPortal,
  fetchParentDpdpRequests,
  submitDpdpRequest,
  UserRole,
} from "@/lib/firestore-service";
import { fetchMyStudentFees } from "@/lib/fee-service";

interface ParentPrivacyClientProps {
  tenantId: string;
  tenantName: string;
  uid: string;
  role: UserRole;
  userName: string;
}

export default function ParentPrivacyClient({
  tenantId,
  tenantName,
  uid,
  role,
  userName,
}: ParentPrivacyClientProps) {
  const [children, setChildren] = useState<ChildPortalData[]>([]);
  const [requests, setRequests] = useState<DpdpRequestDoc[]>([]);
  const [erasureNotes, setErasureNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [childList, dpdpList] = await Promise.all([
        fetchParentChildrenPortal(tenantId, uid, role),
        role === "parent"
          ? fetchParentDpdpRequests(tenantId, uid)
          : Promise.resolve([]),
      ]);
      setChildren(childList);
      setRequests(dpdpList);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load privacy settings."
      );
    } finally {
      setLoading(false);
    }
  }, [tenantId, uid, role]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleConsent(child: ChildPortalData) {
    setBusyKey(`consent_${child.profile.id}`);
    setMessage("");
    setError("");
    try {
      await submitDpdpRequest({
        tenantId,
        parentUid: uid,
        parentName: userName,
        studentId: child.profile.id,
        studentName: child.profile.name,
        requestType: "consent",
        notes: "Parental consent confirmed for educational records.",
      });
      setMessage(`DPDP consent recorded for ${child.profile.name}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record consent.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleErasureRequest(child: ChildPortalData) {
    const note = (erasureNotes[child.profile.id] || "").trim();
    setBusyKey(`erasure_${child.profile.id}`);
    setMessage("");
    setError("");
    try {
      await submitDpdpRequest({
        tenantId,
        parentUid: uid,
        parentName: userName,
        studentId: child.profile.id,
        studentName: child.profile.name,
        requestType: "erasure",
        notes: note || "Parent requested deletion of child records under DPDP.",
      });
      setErasureNotes((prev) => ({ ...prev, [child.profile.id]: "" }));
      setMessage(
        `Data erasure request submitted for ${child.profile.name}. Madrasa Admin will review it.`
      );
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to submit erasure request."
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDownloadData(child: ChildPortalData) {
    setBusyKey(`export_${child.profile.id}`);
    setError("");
    try {
      const feeData = await fetchMyStudentFees(tenantId, child.profile.id).catch(
        () => ({ records: [], payments: [] })
      );
      const bundle = {
        exportedAt: new Date().toISOString(),
        institution: tenantName,
        student: child.profile,
        classInfo: child.classInfo,
        attendanceSummary: child.summary,
        attendanceRecords: child.records,
        hifzSummary: child.hifzSummary,
        hifzRecords: child.hifzRecords,
        tarbiyahSummary: child.tarbiyahSummary,
        tarbiyahRecords: child.tarbiyahRecords,
        feeRecords: feeData.records,
        feePayments: feeData.payments,
      };
      const blob = new Blob([JSON.stringify(bundle, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${child.profile.name.toLowerCase().replace(/\s+/g, "-")}-dpdp-data.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to export data.");
    } finally {
      setBusyKey(null);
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
          <ShieldCheck className="h-6 w-6 text-brand-primary" />
          Privacy &amp; DPDP Data Controls
        </h1>
        <p className="text-sm text-slate-600">
          Manage parental consent, download your child&apos;s data, or request erasure under the DPDP Act.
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

      <div className="space-y-4">
        {children.map((child) => {
          const hasConsent = requests.some(
            (r) =>
              r.studentId === child.profile.id &&
              r.requestType === "consent" &&
              r.status === "granted"
          );
          const pendingErasure = requests.some(
            (r) =>
              r.studentId === child.profile.id &&
              r.requestType === "erasure" &&
              r.status === "pending"
          );

          return (
            <div
              key={child.profile.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {child.profile.name}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Roll No: {child.profile.rollNumber} •{" "}
                    {child.classInfo?.name || "Unassigned"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {hasConsent && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Consent Recorded
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={busyKey === `export_${child.profile.id}`}
                    onClick={() => handleDownloadData(child)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Data (JSON)
                  </button>
                </div>
              </div>

              {role === "parent" && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-4 space-y-2.5">
                    <h3 className="text-xs font-bold uppercase text-slate-700">
                      Parental Consent
                    </h3>
                    <p className="text-xs text-slate-600">
                      Confirm consent for {tenantName} to maintain attendance, Hifz,
                      exam, and fee records for {child.profile.name}.
                    </p>
                    <button
                      type="button"
                      disabled={busyKey === `consent_${child.profile.id}`}
                      onClick={() => handleConsent(child)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-primary-hover disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {hasConsent ? "Re-confirm Consent" : "Grant DPDP Consent"}
                    </button>
                  </div>

                  <div className="rounded-xl bg-red-50/50 border border-red-100 p-4 space-y-2.5">
                    <h3 className="text-xs font-bold uppercase text-red-800">
                      Request Data Erasure
                    </h3>
                    <input
                      type="text"
                      value={erasureNotes[child.profile.id] || ""}
                      onChange={(e) =>
                        setErasureNotes((prev) => ({
                          ...prev,
                          [child.profile.id]: e.target.value,
                        }))
                      }
                      placeholder="Optional reason for erasure..."
                      maxLength={500}
                      disabled={pendingErasure}
                      className="w-full rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={
                        pendingErasure || busyKey === `erasure_${child.profile.id}`
                      }
                      onClick={() => handleErasureRequest(child)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                    >
                      {pendingErasure ? (
                        <>
                          <Clock className="h-3.5 w-3.5" /> Erasure Pending Admin Review
                        </>
                      ) : (
                        <>
                          <Trash2 className="h-3.5 w-3.5" /> Request Erasure
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
