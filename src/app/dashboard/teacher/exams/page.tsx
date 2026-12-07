"use client";

import AuthGuard from "@/components/AuthGuard";
import TeacherExamsClient from "@/components/TeacherExamsClient";

export default function TeacherExamsPage() {
  return (
    <AuthGuard allowedRoles={["teacher", "institution_admin"]}>
      {(session) => (
        <TeacherExamsClient
          tenantId={session.tenant.id}
          userId={session.user.uid}
          userName={session.user.name}
          userRole={session.user.role}
        />
      )}
    </AuthGuard>
  );
}
