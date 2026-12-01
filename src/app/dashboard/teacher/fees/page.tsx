"use client";

import AuthGuard from "@/components/AuthGuard";
import TeacherFeesClient from "@/components/TeacherFeesClient";

export default function TeacherFeesPage() {
  return (
    <AuthGuard allowedRoles={["teacher", "institution_admin"]}>
      {(session) => (
        <TeacherFeesClient
          tenantId={session.tenant.id}
          tenantName={session.tenant.name}
          userId={session.user.uid}
          userName={session.user.name}
        />
      )}
    </AuthGuard>
  );
}
