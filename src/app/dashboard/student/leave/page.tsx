"use client";

import AuthGuard from "@/components/AuthGuard";
import ParentLeaveClient from "@/components/ParentLeaveClient";

export default function StudentLeavePage() {
  return (
    <AuthGuard allowedRoles={["parent", "student"]}>
      {(session) => (
        <ParentLeaveClient
          tenantId={session.tenant.id}
          uid={session.user.uid}
          role={session.user.role}
          userName={session.user.name}
        />
      )}
    </AuthGuard>
  );
}
