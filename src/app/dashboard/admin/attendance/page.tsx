"use client";

import AuthGuard from "@/components/AuthGuard";
import AdminAttendanceReportClient from "@/components/AdminAttendanceReportClient";

export default function AdminAttendanceReportPage() {
  return (
    <AuthGuard allowedRoles={["institution_admin"]}>
      {(session) => (
        <AdminAttendanceReportClient
          tenantId={session.tenant.id}
          tenantName={session.tenant.name}
        />
      )}
    </AuthGuard>
  );
}
