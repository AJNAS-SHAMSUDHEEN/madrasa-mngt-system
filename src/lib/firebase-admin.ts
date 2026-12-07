import { cert, getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import type { UserRole } from "@/lib/firestore-service";

function parseServiceAccount(): Record<string, string> | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim();
  if (!raw) return null;
  try {
    if (raw.startsWith("{")) {
      return JSON.parse(raw) as Record<string, string>;
    }
    const decoded = Buffer.from(raw, "base64").toString("utf8");
    return JSON.parse(decoded) as Record<string, string>;
  } catch {
    return null;
  }
}

export function isAdminSdkConfigured(): boolean {
  return Boolean(
    parseServiceAccount() || process.env.GOOGLE_APPLICATION_CREDENTIALS
  );
}

function getAdminApp(): App {
  const existing = getApps().find((a) => a.name === "madrasathi-admin");
  if (existing) return getApp("madrasathi-admin");

  const serviceAccount = parseServiceAccount();
  if (serviceAccount) {
    return initializeApp(
      {
        credential: cert(serviceAccount),
        projectId:
          serviceAccount.project_id || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      },
      "madrasathi-admin"
    );
  }

  return initializeApp(
    {
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    },
    "madrasathi-admin"
  );
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

export function getAdminDb(): Firestore {
  return getFirestore(getAdminApp());
}

export interface VerifiedAdminSession {
  uid: string;
  tenantId: string;
  role: UserRole;
  name: string;
  email: string;
  status: "active" | "suspended";
}

export async function verifyBearerSession(
  request: Request
): Promise<VerifiedAdminSession | null> {
  if (!isAdminSdkConfigured()) return null;

  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return null;

  const adminAuth = getAdminAuth();
  const decoded = await adminAuth.verifyIdToken(token, true);
  const adminDb = getAdminDb();
  const userSnap = await adminDb.collection("users").doc(decoded.uid).get();
  if (!userSnap.exists) return null;

  const data = userSnap.data() as {
    uid: string;
    tenantId: string;
    role: UserRole;
    name: string;
    email: string;
    status?: "active" | "suspended";
  };

  if (data.status === "suspended") return null;

  return {
    uid: decoded.uid,
    tenantId: data.tenantId,
    role: data.role,
    name: data.name,
    email: data.email,
    status: data.status || "active",
  };
}
