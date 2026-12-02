import test from "node:test";
import assert from "node:assert/strict";
import {
  buildParentAuthEmail,
  isValidParentPin,
  normalizeInstitutionCode,
  normalizeParentMobile,
} from "../src/lib/parent-auth.ts";

test("normalizeParentMobile normalizes Indian and international numbers", () => {
  assert.equal(normalizeParentMobile("8921202909"), "918921202909");
  assert.equal(normalizeParentMobile("+91 89212 02909"), "918921202909");
  assert.equal(normalizeParentMobile("+971501234567"), "971501234567");
  assert.equal(normalizeParentMobile("123"), null);
});

test("isValidParentPin requires a 6-digit numeric PIN", () => {
  assert.equal(isValidParentPin("482910"), true);
  assert.equal(isValidParentPin("12345"), false);
  assert.equal(isValidParentPin("abcdef"), false);
});

test("buildParentAuthEmail builds deterministic synthetic email per institution and mobile", () => {
  const email = buildParentAuthEmail("Al-Noor Academy", "8921202909");
  assert.equal(email, "p.918921202909.al-noor-academy@parent.madrasa.local");
  assert.equal(
    normalizeInstitutionCode("  Al-Noor Academy  "),
    "al-noor-academy"
  );
  assert.equal(buildParentAuthEmail("al-noor-academy", "123"), null);
});
