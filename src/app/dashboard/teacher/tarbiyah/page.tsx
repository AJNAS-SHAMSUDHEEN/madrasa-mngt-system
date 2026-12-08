"use client";

import AuthGuard from "@/components/AuthGuard";
import TeacherTarbiyahClient from "@/components/TeacherTarbiyahClient";

export default function TeacherTarbiyahPage() {
  return (
    <AuthGuard allowedRoles={["teacher", "institution_admin"]}>
      {(session) => (
        <TeacherTarbiyahClient
          tenantId={session.tenant.id}
          userId={session.user.uid}
          userName={session.user.name}
          userRole={session.user.role}
        />
      )}
    </AuthGuard>
  );
}
