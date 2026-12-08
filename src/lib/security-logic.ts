export const PIN_MAX_ATTEMPTS = 5;
export const PIN_LOCKOUT_MS = 15 * 60 * 1000;

export interface PinRateLimitState {
  failedAttempts: number;
  lockedUntilMs: number;
}

export interface PinAttemptEvaluation {
  allowed: boolean;
  attemptsLeft: number;
  remainingSeconds: number;
}

export type AuditAction =
  | "fee_reversal"
  | "pin_reset"
  | "dpdp_consent"
  | "dpdp_erasure";

export interface AuditLogDoc {
  id: string;
  tenantId: string;
  action: AuditAction;
  actorUid: string;
  actorName: string;
  actorRole: "institution_admin" | "teacher" | "parent" | "student";
  targetId: string;
  targetLabel: string;
  details: string;
  createdAt: string;
}

export type DpdpRequestType = "consent" | "erasure";
export type DpdpRequestStatus = "granted" | "pending" | "completed" | "rejected";

export interface DpdpRequestDoc {
  id: string;
  tenantId: string;
  parentUid: string;
  parentName: string;
  studentId: string;
  studentName: string;
  requestType: DpdpRequestType;
  status: DpdpRequestStatus;
  notes: string;
  processedBy: string;
  createdAt: string;
}

/**
 * Evaluates whether a parent PIN login attempt is allowed under the lockout window.
 */
export function evaluatePinAttemptState(
  state: PinRateLimitState | null | undefined,
  nowMs = Date.now()
): PinAttemptEvaluation {
  if (!state) {
    return {
      allowed: true,
      attemptsLeft: PIN_MAX_ATTEMPTS,
      remainingSeconds: 0,
    };
  }

  if (state.lockedUntilMs > nowMs) {
    const remainingSeconds = Math.max(
      1,
      Math.ceil((state.lockedUntilMs - nowMs) / 1000)
    );
    return {
      allowed: false,
      attemptsLeft: 0,
      remainingSeconds,
    };
  }

  // Lockout expired -> counter resets
  if (state.lockedUntilMs > 0 && state.lockedUntilMs <= nowMs) {
    return {
      allowed: true,
      attemptsLeft: PIN_MAX_ATTEMPTS,
      remainingSeconds: 0,
    };
  }

  const attemptsLeft = Math.max(0, PIN_MAX_ATTEMPTS - state.failedAttempts);
  return {
    allowed: attemptsLeft > 0,
    attemptsLeft,
    remainingSeconds: 0,
  };
}

/**
 * Computes the next rate-limit state after a failed parent PIN attempt.
 */
export function computeNextPinFailureState(
  prev: PinRateLimitState | null | undefined,
  nowMs = Date.now()
): PinRateLimitState {
  const prevExpired =
    prev && prev.lockedUntilMs > 0 && prev.lockedUntilMs <= nowMs;
  const currentFailures = !prev || prevExpired ? 0 : prev.failedAttempts;
  const nextFailures = currentFailures + 1;
  const lockedUntilMs =
    nextFailures >= PIN_MAX_ATTEMPTS ? nowMs + PIN_LOCKOUT_MS : 0;

  return {
    failedAttempts: nextFailures,
    lockedUntilMs,
  };
}
