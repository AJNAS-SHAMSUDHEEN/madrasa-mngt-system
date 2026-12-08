"use client";

import AuthGuard from "@/components/AuthGuard";
import TeacherMyLeaveClient from "@/components/TeacherMyLeaveClient";

export default function TeacherMyLeavePage() {
  return (
    <AuthGuard allowedRoles={["teacher"]}>
      {(session) => (
        <TeacherMyLeaveClient
          tenantId={session.tenant.id}
          userId={session.user.uid}
          userName={session.user.name}
        />
      )}
    </AuthGuard>
  );
}
