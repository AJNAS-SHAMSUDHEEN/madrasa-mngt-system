import { NextResponse } from "next/server";
import {
  getAdminAuth,
  getAdminDb,
  isAdminSdkConfigured,
  verifyBearerSession,
} from "@/lib/firebase-admin";

const TENANT_COLLECTIONS = [
  "attendance_records",
  "hifz_records",
  "tarbiyah_records",
  "announcements",
  "leave_requests",
  "exams",
  "exam_results",
  "timetable_slots",
  "staff_leave_requests",
  "audit_logs",
  "dpdp_requests",
  "fee_corrections",
  "fee_payments",
  "fee_records",
  "student_fee_assignments",
  "fee_plans",
  "student_profiles",
  "parent_links",
  "classes",
  "users",
];

export async function POST(request: Request) {
  if (!isAdminSdkConfigured()) {
    return NextResponse.json(
      {
        error:
          "Firebase Admin SDK is not configured on the server (missing FIREBASE_SERVICE_ACCOUNT_KEY).",
        code: "ADMIN_SDK_UNCONFIGURED",
      },
      { status: 503 }
    );
  }

  try {
    const actor = await verifyBearerSession(request);
    if (!actor || actor.role !== "super_admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const tenantId = String(body.tenantId || "").trim();
    if (!tenantId || tenantId === "madrasathi-hq") {
      return NextResponse.json(
        { error: "Valid non-platform tenantId is required." },
        { status: 400 }
      );
    }

    const adminDb = getAdminDb();
    const adminAuth = getAdminAuth();
    let deletedDocs = 0;
    let deletedAuthUsers = 0;

    // 1. Delete Firebase Auth users belonging to this tenant (never super_admin)
    const usersSnap = await adminDb
      .collection("users")
      .where("tenantId", "==", tenantId)
      .get();

    for (const userDoc of usersSnap.docs) {
      const data = userDoc.data() as { role?: string };
      if (data.role === "super_admin") continue;
      try {
        await adminAuth.deleteUser(userDoc.id);
        deletedAuthUsers++;
      } catch {
        // Ignore if user already removed from Auth
      }
    }

    // 2. Delete all tenant-scoped Firestore collections in batches
    for (const colName of TENANT_COLLECTIONS) {
      const snap = await adminDb
        .collection(colName)
        .where("tenantId", "==", tenantId)
        .get();

      for (let i = 0; i < snap.docs.length; i += 400) {
        const batch = adminDb.batch();
        const chunk = snap.docs.slice(i, i + 400);
        for (const docSnap of chunk) {
          if (colName === "users" && docSnap.data().role === "super_admin") continue;
          batch.delete(docSnap.ref);
          deletedDocs++;
        }
        await batch.commit();
      }
    }

    // 3. Delete fee_settings and tenant root doc
    await adminDb.collection("fee_settings").doc(tenantId).delete().catch(() => {});
    await adminDb.collection("tenants").doc(tenantId).delete();
    deletedDocs++;

    return NextResponse.json({
      ok: true,
      deletedDocs,
      deletedAuthUsers,
    });
  } catch (error) {
    console.error("Delete tenant error:", error);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
