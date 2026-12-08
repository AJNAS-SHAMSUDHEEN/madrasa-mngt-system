import { NextResponse } from "next/server";
import {
  getAdminAuth,
  getAdminDb,
  isAdminSdkConfigured,
  verifyBearerSession,
} from "@/lib/firebase-admin";
import { isValidParentPin } from "@/lib/parent-auth";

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
      (actor.role !== "institution_admin" && actor.role !== "teacher")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const parentUid = String(body.parentUid || "").trim();
    const newPin = String(body.newPin || "").trim();

    if (!parentUid || !isValidParentPin(newPin)) {
      return NextResponse.json(
        { error: "Valid parentUid and 6-digit numeric PIN are required." },
        { status: 400 }
      );
    }

    const adminDb = getAdminDb();
    const parentSnap = await adminDb.collection("users").doc(parentUid).get();
    if (!parentSnap.exists) {
      return NextResponse.json({ error: "Parent user not found." }, { status: 404 });
    }

    const parent = parentSnap.data() as {
      tenantId: string;
      role: string;
      name?: string;
      phone?: string;
    };
    if (parent.tenantId !== actor.tenantId || parent.role !== "parent") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await getAdminAuth().updateUser(parentUid, { password: newPin });

    const actorSnap = await adminDb.collection("users").doc(actor.uid).get();
    const actorName =
      (actorSnap.data() as { name?: string } | undefined)?.name || "Staff";
    const logRef = adminDb.collection("audit_logs").doc();
    await logRef.set({
      id: logRef.id,
      tenantId: actor.tenantId,
      action: "pin_reset",
      actorUid: actor.uid,
      actorName,
      actorRole: actor.role,
      targetId: parentUid,
      targetLabel: parent.name || parent.phone || parentUid,
      details: `Parent 6-digit PIN reset by ${actorName}.`,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Reset parent PIN error:", error);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
