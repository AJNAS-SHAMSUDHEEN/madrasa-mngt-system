import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAnalytics, isSupported, type Analytics } from "firebase/analytics";
import {
  browserLocalPersistence,
  getAuth,
  setPersistence,
  type Auth,
} from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";
import { getAppEnvironment } from "@/lib/env";

export const APP_ENVIRONMENT = getAppEnvironment();

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "",
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || "",
};

function getSafeApp(): FirebaseApp {
  const existing = getApps().find((a) => a.name === "[DEFAULT]");
  if (existing) return getApp("[DEFAULT]");

  if (typeof window !== "undefined" && !firebaseConfig.apiKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_FIREBASE_* environment variables. Configure .env.local or Vercel Environment Variables."
    );
  }

  return initializeApp(
    firebaseConfig.apiKey
      ? firebaseConfig
      : {
          apiKey: "build-placeholder",
          authDomain: "localhost",
          projectId: "build-placeholder",
          appId: "1:000000000000:web:0000000000000000000000",
        }
  );
}

export const firebaseApp: FirebaseApp = getSafeApp();
export const firebaseAuth: Auth = getAuth(firebaseApp);

if (typeof window !== "undefined") {
  void setPersistence(firebaseAuth, browserLocalPersistence).catch(() => {});
}

function createFirestore(): Firestore {
  if (typeof window === "undefined") {
    return getFirestore(firebaseApp);
  }
  try {
    return initializeFirestore(firebaseApp, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    return getFirestore(firebaseApp);
  }
}

export const firestoreDb: Firestore = createFirestore();

export function getSecondaryAuth(): Auth {
  const existing = getApps().find((a) => a.name === "secondary-provisioner");
  const secondaryApp =
    existing || initializeApp(firebaseConfig, "secondary-provisioner");
  return getAuth(secondaryApp);
}

let analyticsPromise: Promise<Analytics | null> | null = null;

export function getFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === "undefined" || !firebaseConfig.measurementId) {
    return Promise.resolve(null);
  }
  if (!analyticsPromise) {
    analyticsPromise = isSupported()
      .then((supported) => (supported ? getAnalytics(firebaseApp) : null))
      .catch(() => null);
  }
  return analyticsPromise;
}
