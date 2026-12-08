"use client";

import AuthGuard from "@/components/AuthGuard";
import AdminStaffClient from "@/components/AdminStaffClient";

export default function AdminStaffPage() {
  return (
    <AuthGuard allowedRoles={["institution_admin"]}>
      {(session) => (
        <AdminStaffClient
          tenantId={session.tenant.id}
          userId={session.user.uid}
          userName={session.user.name}
        />
      )}
    </AuthGuard>
  );
}
