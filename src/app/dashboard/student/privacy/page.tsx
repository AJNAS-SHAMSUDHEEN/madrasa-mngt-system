"use client";

import AuthGuard from "@/components/AuthGuard";
import ParentPrivacyClient from "@/components/ParentPrivacyClient";

export default function StudentPrivacyPage() {
  return (
    <AuthGuard allowedRoles={["parent", "student"]}>
      {(session) => (
        <ParentPrivacyClient
          tenantId={session.tenant.id}
          tenantName={session.tenant.name}
          uid={session.user.uid}
          role={session.user.role}
          userName={session.user.name}
        />
      )}
    </AuthGuard>
  );
}
