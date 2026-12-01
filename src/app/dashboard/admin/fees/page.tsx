"use client";

import AuthGuard from "@/components/AuthGuard";
import AdminFeesClient from "@/components/AdminFeesClient";

export default function AdminFeesPage() {
  return (
    <AuthGuard allowedRoles={["institution_admin"]}>
      {(session) => (
        <AdminFeesClient
          tenantId={session.tenant.id}
          tenantName={session.tenant.name}
          adminUid={session.user.uid}
          adminName={session.user.name}
        />
      )}
    </AuthGuard>
  );
}
