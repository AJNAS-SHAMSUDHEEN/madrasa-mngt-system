"use client";

import AuthGuard from "@/components/AuthGuard";
import StudentTimetableClient from "@/components/StudentTimetableClient";

export default function StudentTimetablePage() {
  return (
    <AuthGuard allowedRoles={["parent", "student"]}>
      {(session) => (
        <StudentTimetableClient
          tenantId={session.tenant.id}
          uid={session.user.uid}
          role={session.user.role}
        />
      )}
    </AuthGuard>
  );
}
