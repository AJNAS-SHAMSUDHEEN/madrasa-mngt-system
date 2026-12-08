import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getAdminDb, isAdminSdkConfigured } from "@/lib/firebase-admin";
import { normalizeParentMobile } from "@/lib/parent-auth";
import {
  computeNextPinFailureState,
  evaluatePinAttemptState,
  type PinRateLimitState,
} from "@/lib/security-logic";

const memoryFallback = new Map<string, PinRateLimitState>();

function buildRateLimitKey(institutionCode: string, mobile: string): string {
  const slug = institutionCode
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "");
  const phone = normalizeParentMobile(mobile);
  return crypto
    .createHash("sha256")
    .update(`${slug}:${phone}`)
    .digest("hex")
    .slice(0, 40);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = String(body.action || "check");
    const institutionCode = String(body.institutionCode || "").trim();
    const mobile = String(body.mobile || "").trim();

    if (!institutionCode || !mobile) {
      return NextResponse.json(
        { error: "institutionCode and mobile are required." },
        { status: 400 }
      );
    }

    const key = buildRateLimitKey(institutionCode, mobile);
    const nowMs = Date.now();
    const useFirestore = isAdminSdkConfigured();

    let current: PinRateLimitState | null = null;
    if (useFirestore) {
      const snap = await getAdminDb()
        .collection("pin_rate_limits")
        .doc(key)
        .get();
      if (snap.exists) {
        current = snap.data() as PinRateLimitState;
      }
    } else {
      current = memoryFallback.get(key) ?? null;
    }

    if (action === "reset") {
      if (useFirestore) {
        await getAdminDb().collection("pin_rate_limits").doc(key).delete();
      } else {
        memoryFallback.delete(key);
      }
      return NextResponse.json({
        allowed: true,
        attemptsLeft: 5,
        remainingSeconds: 0,
      });
    }

    if (action === "record_failure") {
      const nextState = computeNextPinFailureState(current, nowMs);
      if (useFirestore) {
        await getAdminDb()
          .collection("pin_rate_limits")
          .doc(key)
          .set({ ...nextState, updatedAt: new Date(nowMs).toISOString() });
      } else {
        memoryFallback.set(key, nextState);
      }
      const evaluation = evaluatePinAttemptState(nextState, nowMs);
      return NextResponse.json(evaluation);
    }

    const evaluation = evaluatePinAttemptState(current, nowMs);
    return NextResponse.json(evaluation, {
      status: evaluation.allowed ? 200 : 429,
    });
  } catch (error) {
    console.error("Parent PIN guard error:", error);
    return NextResponse.json(
      { allowed: true, attemptsLeft: 5, remainingSeconds: 0 },
      { status: 200 }
    );
  }
}
