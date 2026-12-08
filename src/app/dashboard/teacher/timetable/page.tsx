"use client";

import AuthGuard from "@/components/AuthGuard";
import TimetableManagerClient from "@/components/TimetableManagerClient";

export default function TeacherTimetablePage() {
  return (
    <AuthGuard allowedRoles={["teacher", "institution_admin"]}>
      {(session) => (
        <TimetableManagerClient
          tenantId={session.tenant.id}
          userId={session.user.uid}
          userName={session.user.name}
          userRole={session.user.role}
        />
      )}
    </AuthGuard>
  );
}
