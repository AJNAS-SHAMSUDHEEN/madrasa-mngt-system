import test from "node:test";
import assert from "node:assert/strict";
import {
  computeNextPinFailureState,
  evaluatePinAttemptState,
  PIN_LOCKOUT_MS,
  PIN_MAX_ATTEMPTS,
} from "../src/lib/security-logic.ts";

test("evaluatePinAttemptState allows fresh attempts and blocks during lockout", () => {
  const now = 1_700_000_000_000;
  const fresh = evaluatePinAttemptState(null, now);
  assert.equal(fresh.allowed, true);
  assert.equal(fresh.attemptsLeft, PIN_MAX_ATTEMPTS);

  const locked = evaluatePinAttemptState(
    { failedAttempts: PIN_MAX_ATTEMPTS, lockedUntilMs: now + 60_000 },
    now
  );
  assert.equal(locked.allowed, false);
  assert.equal(locked.attemptsLeft, 0);
  assert.equal(locked.remainingSeconds, 60);

  // After lockout expires, attempts reset
  const expired = evaluatePinAttemptState(
    { failedAttempts: PIN_MAX_ATTEMPTS, lockedUntilMs: now - 1000 },
    now
  );
  assert.equal(expired.allowed, true);
  assert.equal(expired.attemptsLeft, PIN_MAX_ATTEMPTS);
});

test("computeNextPinFailureState triggers 15-minute lockout on 5th failed attempt", () => {
  const now = 1_700_000_000_000;
  let state = computeNextPinFailureState(null, now);
  assert.equal(state.failedAttempts, 1);
  assert.equal(state.lockedUntilMs, 0);

  for (let i = 2; i < PIN_MAX_ATTEMPTS; i++) {
    state = computeNextPinFailureState(state, now);
    assert.equal(state.lockedUntilMs, 0);
  }

  state = computeNextPinFailureState(state, now);
  assert.equal(state.failedAttempts, PIN_MAX_ATTEMPTS);
  assert.equal(state.lockedUntilMs, now + PIN_LOCKOUT_MS);
});
