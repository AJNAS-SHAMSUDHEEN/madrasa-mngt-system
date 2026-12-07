import { NextResponse } from "next/server";
import {
  getAdminAuth,
  getAdminDb,
  isAdminSdkConfigured,
  verifyBearerSession,
} from "@/lib/firebase-admin";

export async function POST(request: Request) {
  if (!isAdminSdkConfigured()) {
    return NextResponse.json(
      { error: "Firebase Admin SDK is not configured." },
      { status: 503 }
    );
  }

  try {
    const actor = await verifyBearerSession(request);
    if (
      !actor ||
      (actor.role !== "super_admin" && actor.role !== "institution_admin")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const targetUid = String(body.targetUid || "").trim();
    const status = body.status === "suspended" ? "suspended" : "active";

    if (!targetUid || targetUid === actor.uid) {
      return NextResponse.json(
        { error: "Valid targetUid (not self) is required." },
        { status: 400 }
      );
    }

    const adminDb = getAdminDb();
    const adminAuth = getAdminAuth();
    const targetSnap = await adminDb.collection("users").doc(targetUid).get();
    if (!targetSnap.exists) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const target = targetSnap.data() as {
      tenantId: string;
      role: string;
    };

    if (target.role === "super_admin") {
      return NextResponse.json(
        { error: "Cannot modify super_admin status via this endpoint." },
        { status: 403 }
      );
    }
    if (actor.role === "institution_admin" && target.tenantId !== actor.tenantId) {
      return NextResponse.json({ error: "Cross-institution forbidden." }, { status: 403 });
    }

    await adminDb.collection("users").doc(targetUid).update({ status });
    await adminAuth.updateUser(targetUid, { disabled: status === "suspended" });
    await adminAuth.setCustomUserClaims(targetUid, {
      role: target.role,
      tenantId: target.tenantId,
      status,
    });

    if (status === "suspended") {
      await adminAuth.revokeRefreshTokens(targetUid);
    }

    return NextResponse.json({ ok: true, targetUid, status });
  } catch (error) {
    console.error("Set user status error:", error);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
