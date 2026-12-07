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
    if (!actor || actor.role !== "super_admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const targetUid = String(body.targetUid || "").trim();
    if (!targetUid) {
      return NextResponse.json({ error: "targetUid is required." }, { status: 400 });
    }

    const adminDb = getAdminDb();
    const userSnap = await adminDb.collection("users").doc(targetUid).get();
    if (!userSnap.exists) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const data = userSnap.data() as {
      role: string;
      tenantId: string;
      status?: string;
    };

    await getAdminAuth().setCustomUserClaims(targetUid, {
      role: data.role,
      tenantId: data.tenantId,
      status: data.status || "active",
    });

    return NextResponse.json({ ok: true, targetUid, role: data.role });
  } catch (error) {
    console.error("Sync claims error:", error);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
