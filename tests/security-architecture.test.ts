import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

test("firebase.ts does not contain hardcoded API keys", () => {
  const src = fs.readFileSync(path.join(ROOT, "src", "lib", "firebase.ts"), "utf8");
  assert.equal(/AIzaSy/.test(src), false, "Hardcoded Firebase API key must not exist");
});

test("firestore.rules enforces active user/tenant, role isolation, and default-deny", () => {
  const rules = fs.readFileSync(path.join(ROOT, "firestore.rules"), "utf8");
  assert.match(rules, /function isActiveUser\(\)/);
  assert.match(rules, /function isActiveTenant\(tenantId\)/);
  assert.match(rules, /function isAssignedTeacherOfClass\(tenantId, classId\)/);
  assert.match(rules, /function isParentOfStudent\(tenantId, studentId\)/);
  assert.match(rules, /allow read, write: if false;/);
});
