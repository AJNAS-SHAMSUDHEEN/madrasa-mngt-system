"use client";

import AuthGuard from "@/components/AuthGuard";
import TeacherHifzClient from "@/components/TeacherHifzClient";

export default function TeacherHifzPage() {
  return (
    <AuthGuard allowedRoles={["teacher", "institution_admin"]}>
      {(session) => (
        <TeacherHifzClient
          tenantId={session.tenant.id}
          userId={session.user.uid}
          userName={session.user.name}
          userRole={session.user.role}
        />
      )}
    </AuthGuard>
  );
}
