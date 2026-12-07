"use client";

import AuthGuard from "@/components/AuthGuard";
import TeacherLeaveClient from "@/components/TeacherLeaveClient";

export default function TeacherLeavePage() {
  return (
    <AuthGuard allowedRoles={["teacher", "institution_admin"]}>
      {(session) => (
        <TeacherLeaveClient
          tenantId={session.tenant.id}
          userId={session.user.uid}
          userName={session.user.name}
          userRole={session.user.role}
        />
      )}
    </AuthGuard>
  );
}
