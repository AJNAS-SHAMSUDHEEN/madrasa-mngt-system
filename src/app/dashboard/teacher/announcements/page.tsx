"use client";

import AuthGuard from "@/components/AuthGuard";
import AnnouncementsManagerClient from "@/components/AnnouncementsManagerClient";

export default function TeacherAnnouncementsPage() {
  return (
    <AuthGuard allowedRoles={["teacher", "institution_admin"]}>
      {(session) => (
        <AnnouncementsManagerClient
          tenantId={session.tenant.id}
          userId={session.user.uid}
          userName={session.user.name}
          userRole={session.user.role}
        />
      )}
    </AuthGuard>
  );
}
