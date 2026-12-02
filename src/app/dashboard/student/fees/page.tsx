"use client";

import AuthGuard from "@/components/AuthGuard";
import StudentFeesClient from "@/components/StudentFeesClient";

export default function StudentFeesPage() {
  return (
    <AuthGuard allowedRoles={["parent", "student"]}>
      {(session) => (
        <StudentFeesClient
          tenantId={session.tenant.id}
          tenantName={session.tenant.name}
          uid={session.user.uid}
          role={session.user.role}
        />
      )}
    </AuthGuard>
  );
}
