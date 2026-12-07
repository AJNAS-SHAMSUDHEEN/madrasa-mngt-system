"use client";

import AuthGuard from "@/components/AuthGuard";
import ParentAnnouncementsClient from "@/components/ParentAnnouncementsClient";

export default function StudentAnnouncementsPage() {
  return (
    <AuthGuard allowedRoles={["parent", "student"]}>
      {(session) => (
        <ParentAnnouncementsClient
          tenantId={session.tenant.id}
          uid={session.user.uid}
          role={session.user.role}
        />
      )}
    </AuthGuard>
  );
}
