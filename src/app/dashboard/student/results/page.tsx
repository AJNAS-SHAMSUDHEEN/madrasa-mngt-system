"use client";

import AuthGuard from "@/components/AuthGuard";
import StudentResultsClient from "@/components/StudentResultsClient";

export default function StudentResultsPage() {
  return (
    <AuthGuard allowedRoles={["parent", "student"]}>
      {(session) => (
        <StudentResultsClient
          tenantId={session.tenant.id}
          tenantName={session.tenant.name}
          uid={session.user.uid}
          role={session.user.role}
        />
      )}
    </AuthGuard>
  );
}
