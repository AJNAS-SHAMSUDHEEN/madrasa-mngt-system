"use client";

import AuthGuard from "@/components/AuthGuard";
import AdminSecurityClient from "@/components/AdminSecurityClient";

export default function AdminSecurityPage() {
  return (
    <AuthGuard allowedRoles={["institution_admin"]}>
      {(session) => (
        <AdminSecurityClient
          tenantId={session.tenant.id}
          userId={session.user.uid}
        />
      )}
    </AuthGuard>
  );
}
