import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { firestoreDb } from "@/lib/firebase";
import {
  allocateInstallmentPayments,
  buildFeeRecordId,
  buildInstallments,
  computeEffectiveFeeAmount,
  computeFeeRecordStatus,
  ExcessPaymentPolicy,
  FeeCategory,
  FeeFrequency,
  FeeInstallment,
  FeeRecordStatus,
  formatReceiptNumber,
  PaymentMethod,
  PaymentStatus,
  roundCurrency,
  validateAndApplyPaymentAmount,
} from "@/lib/fee-logic";
import { ClassDoc, StudentProfileDoc } from "@/lib/firestore-service";

export interface FeeSettingsDoc {
  tenantId: string;
  requireTeacherPaymentVerification: boolean;
  excessPaymentPolicy: ExcessPaymentPolicy;
  receiptPrefix: string;
  nextReceiptSeq: number;
  updatedAt: string;
}

export interface FeePlanDoc {
  id: string;
  tenantId: string;
  name: string;
  category: FeeCategory;
  classId: string;
  className: string;
  amount: number;
  frequency: FeeFrequency;
  dueDayOfMonth: number;
  academicYear: string;
  description: string;
  allowInstallments: boolean;
  installmentCount: number;
  status: "active" | "inactive";
  createdAt: string;
  updatedAt: string;
}

export interface StudentFeeAssignmentDoc {
  id: string;
  tenantId: string;
  studentId: string;
  classId: string;
  planId: string;
  planName: string;
  customAmount: number | null;
  discountAmount: number;
  discountReason: string;
  effectiveAmount: number;
  status: "active" | "inactive";
  updatedAt: string;
}

export interface FeeRecordDoc {
  id: string;
  tenantId: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  classId: string;
  className: string;
  guardianName: string;
  guardianPhone: string;
  planId: string;
  planName: string;
  category: FeeCategory;
  academicYear: string;
  feePeriod: string;
  dueDate: string;
  totalPayable: number;
  paidAmount: number;
  pendingVerificationAmount: number;
  balanceAmount: number;
  status: FeeRecordStatus;
  installments: FeeInstallment[];
  createdAt: string;
  updatedAt: string;
}

export interface FeePaymentDoc {
  id: string;
  tenantId: string;
  feeRecordId: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  classId: string;
  className: string;
  feePeriod: string;
  planName: string;
  installmentIndex: number | null;
  amount: number;
  paymentDate: string;
  method: PaymentMethod;
  referenceNumber: string;
  recordedBy: string;
  recordedByName: string;
  recordedByRole: "institution_admin" | "teacher";
  status: PaymentStatus;
  verifiedBy: string | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
  rejectionReason: string;
  receiptNumber: string;
  remarks: string;
  createdAt: string;
}

export interface FeeCorrectionDoc {
  id: string;
  tenantId: string;
  paymentId: string;
  feeRecordId: string;
  studentId: string;
  action: "reversal" | "amount_correction";
  originalAmount: number;
  correctedAmount: number;
  reason: string;
  performedBy: string;
  performedByName: string;
  createdAt: string;
}

export async function getOrInitFeeSettings(tenantId: string): Promise<FeeSettingsDoc> {
  const ref = doc(firestoreDb, "fee_settings", tenantId);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    return snap.data() as FeeSettingsDoc;
  }
  const defaults: FeeSettingsDoc = {
    tenantId,
    requireTeacherPaymentVerification: true,
    excessPaymentPolicy: "reject",
    receiptPrefix: "RCPT",
    nextReceiptSeq: 1,
    updatedAt: new Date().toISOString(),
  };
  await setDoc(ref, defaults);
  return defaults;
}

export async function updateFeeSettings(
  tenantId: string,
  patch: Partial<
    Pick<
      FeeSettingsDoc,
      "requireTeacherPaymentVerification" | "excessPaymentPolicy" | "receiptPrefix"
    >
  >
) {
  await getOrInitFeeSettings(tenantId);
  await updateDoc(doc(firestoreDb, "fee_settings", tenantId), {
    ...patch,
    updatedAt: new Date().toISOString(),
  });
}

export async function fetchFeePlans(tenantId: string): Promise<FeePlanDoc[]> {
  const snap = await getDocs(
    query(collection(firestoreDb, "fee_plans"), where("tenantId", "==", tenantId))
  );
  return snap.docs
    .map((d) => d.data() as FeePlanDoc)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createFeePlan(
  tenantId: string,
  params: Omit<FeePlanDoc, "id" | "tenantId" | "createdAt" | "updatedAt">
): Promise<FeePlanDoc> {
  const ref = doc(collection(firestoreDb, "fee_plans"));
  const now = new Date().toISOString();
  const plan: FeePlanDoc = {
    id: ref.id,
    tenantId,
    name: params.name.trim(),
    category: params.category,
    classId: params.classId || "",
    className: params.className || "All Classes",
    amount: Math.max(0, roundCurrency(params.amount)),
    frequency: params.frequency,
    dueDayOfMonth: Math.max(1, Math.min(28, Math.floor(params.dueDayOfMonth || 10))),
    academicYear: params.academicYear.trim(),
    description: params.description.trim(),
    allowInstallments: Boolean(params.allowInstallments),
    installmentCount: params.allowInstallments
      ? Math.max(1, Math.min(12, Math.floor(params.installmentCount || 1)))
      : 1,
    status: params.status || "active",
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(ref, plan);
  return plan;
}

export async function updateFeePlan(
  planId: string,
  patch: Partial<Omit<FeePlanDoc, "id" | "tenantId" | "createdAt">>
) {
  await updateDoc(doc(firestoreDb, "fee_plans", planId), {
    ...patch,
    updatedAt: new Date().toISOString(),
  });
}

export async function fetchStudentFeeAssignments(
  tenantId: string
): Promise<StudentFeeAssignmentDoc[]> {
  const snap = await getDocs(
    query(
      collection(firestoreDb, "student_fee_assignments"),
      where("tenantId", "==", tenantId)
    )
  );
  return snap.docs.map((d) => d.data() as StudentFeeAssignmentDoc);
}

export async function upsertStudentFeeAssignment(params: {
  tenantId: string;
  studentId: string;
  classId: string;
  plan: FeePlanDoc;
  customAmount: number | null;
  discountAmount: number;
  discountReason: string;
}): Promise<StudentFeeAssignmentDoc> {
  const id = `${params.tenantId}_${params.studentId}_${params.plan.id}`;
  const effectiveAmount = computeEffectiveFeeAmount({
    planAmount: params.plan.amount,
    customAmount: params.customAmount,
    discountAmount: params.discountAmount,
  });
  const docData: StudentFeeAssignmentDoc = {
    id,
    tenantId: params.tenantId,
    studentId: params.studentId,
    classId: params.classId,
    planId: params.plan.id,
    planName: params.plan.name,
    customAmount: params.customAmount,
    discountAmount: Math.max(0, roundCurrency(params.discountAmount)),
    discountReason: params.discountReason.trim(),
    effectiveAmount,
    status: "active",
    updatedAt: new Date().toISOString(),
  };
  await setDoc(doc(firestoreDb, "student_fee_assignments", id), docData);
  return docData;
}

export async function generateFeeRecordsForPlan(params: {
  tenantId: string;
  plan: FeePlanDoc;
  feePeriod: string; // e.g. "2026-06" for monthly, or "2026-27" for one-time/annual
  students: StudentProfileDoc[];
  classes: ClassDoc[];
  assignments: StudentFeeAssignmentDoc[];
  existingRecords: FeeRecordDoc[];
}): Promise<{ createdCount: number; skippedCount: number }> {
  const classMap: Record<string, string> = {};
  for (const c of params.classes) classMap[c.id] = c.name;

  const existingIds = new Set(params.existingRecords.map((r) => r.id));
  const assignmentByStudent: Record<string, StudentFeeAssignmentDoc> = {};
  for (const a of params.assignments) {
    if (a.planId === params.plan.id && a.status === "active") {
      assignmentByStudent[a.studentId] = a;
    }
  }

  const targetStudents = params.students.filter((s) => {
    if (s.status !== "active") return false;
    if (params.plan.classId && s.classId !== params.plan.classId) return false;
    return true;
  });

  const baseDueDate = /^\d{4}-\d{2}$/.test(params.feePeriod)
    ? `${params.feePeriod}-${String(params.plan.dueDayOfMonth).padStart(2, "0")}`
    : `${new Date().toISOString().slice(0, 7)}-${String(
        params.plan.dueDayOfMonth
      ).padStart(2, "0")}`;

  const now = new Date().toISOString();
  const todayIso = now.slice(0, 10);
  const batch = writeBatch(firestoreDb);
  let createdCount = 0;
  let skippedCount = 0;

  for (const student of targetStudents) {
    const recordId = buildFeeRecordId({
      tenantId: params.tenantId,
      studentId: student.id,
      planId: params.plan.id,
      feePeriod: params.feePeriod,
    });

    if (existingIds.has(recordId)) {
      skippedCount++;
      continue;
    }

    const assignment = assignmentByStudent[student.id];
    const totalPayable = assignment
      ? assignment.effectiveAmount
      : params.plan.amount;

    const installments = buildInstallments({
      totalPayable,
      installmentCount: params.plan.allowInstallments
        ? params.plan.installmentCount
        : 1,
      baseDueDate,
    });

    const { balanceAmount, status } = computeFeeRecordStatus({
      totalPayable,
      paidAmount: 0,
      pendingVerificationAmount: 0,
      dueDate: baseDueDate,
      todayIso,
    });

    const record: FeeRecordDoc = {
      id: recordId,
      tenantId: params.tenantId,
      studentId: student.id,
      studentName: student.name,
      rollNumber: student.rollNumber,
      classId: student.classId || "",
      className: student.classId ? classMap[student.classId] || "" : "",
      guardianName: student.guardianName || "",
      guardianPhone: student.guardianPhone || "",
      planId: params.plan.id,
      planName: params.plan.name,
      category: params.plan.category,
      academicYear: params.plan.academicYear,
      feePeriod: params.feePeriod,
      dueDate: baseDueDate,
      totalPayable,
      paidAmount: 0,
      pendingVerificationAmount: 0,
      balanceAmount,
      status,
      installments,
      createdAt: now,
      updatedAt: now,
    };

    batch.set(doc(firestoreDb, "fee_records", recordId), record);
    createdCount++;
  }

  if (createdCount > 0) {
    await batch.commit();
  }

  return { createdCount, skippedCount };
}

export async function fetchFeeRecordsForAdmin(tenantId: string): Promise<FeeRecordDoc[]> {
  const snap = await getDocs(
    query(collection(firestoreDb, "fee_records"), where("tenantId", "==", tenantId))
  );
  const todayIso = new Date().toISOString().slice(0, 10);
  return snap.docs
    .map((d) => {
      const r = d.data() as FeeRecordDoc;
      const computed = computeFeeRecordStatus({
        totalPayable: r.totalPayable,
        paidAmount: r.paidAmount,
        pendingVerificationAmount: r.pendingVerificationAmount,
        dueDate: r.dueDate,
        todayIso,
        isWaived: r.status === "waived",
      });
      return { ...r, ...computed };
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function fetchFeeRecordsForTeacher(
  tenantId: string,
  assignedClassIds: string[]
): Promise<FeeRecordDoc[]> {
  if (assignedClassIds.length === 0) return [];
  const todayIso = new Date().toISOString().slice(0, 10);
  const results: FeeRecordDoc[] = [];

  for (const classId of assignedClassIds) {
    const snap = await getDocs(
      query(
        collection(firestoreDb, "fee_records"),
        where("tenantId", "==", tenantId),
        where("classId", "==", classId)
      )
    );
    snap.forEach((d) => {
      const r = d.data() as FeeRecordDoc;
      const computed = computeFeeRecordStatus({
        totalPayable: r.totalPayable,
        paidAmount: r.paidAmount,
        pendingVerificationAmount: r.pendingVerificationAmount,
        dueDate: r.dueDate,
        todayIso,
        isWaived: r.status === "waived",
      });
      results.push({ ...r, ...computed });
    });
  }

  return results.sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
}

export async function fetchFeePaymentsForAdmin(tenantId: string): Promise<FeePaymentDoc[]> {
  const snap = await getDocs(
    query(collection(firestoreDb, "fee_payments"), where("tenantId", "==", tenantId))
  );
  return snap.docs
    .map((d) => d.data() as FeePaymentDoc)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function fetchFeePaymentsForTeacher(
  tenantId: string,
  assignedClassIds: string[]
): Promise<FeePaymentDoc[]> {
  if (assignedClassIds.length === 0) return [];
  const results: FeePaymentDoc[] = [];
  for (const classId of assignedClassIds) {
    const snap = await getDocs(
      query(
        collection(firestoreDb, "fee_payments"),
        where("tenantId", "==", tenantId),
        where("classId", "==", classId)
      )
    );
    snap.forEach((d) => results.push(d.data() as FeePaymentDoc));
  }
  return results.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function fetchMyStudentFees(tenantId: string, studentId: string) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [recordsSnap, paymentsSnap] = await Promise.all([
    getDocs(
      query(
        collection(firestoreDb, "fee_records"),
        where("tenantId", "==", tenantId),
        where("studentId", "==", studentId)
      )
    ),
    getDocs(
      query(
        collection(firestoreDb, "fee_payments"),
        where("tenantId", "==", tenantId),
        where("studentId", "==", studentId)
      )
    ),
  ]);

  const records = recordsSnap.docs
    .map((d) => {
      const r = d.data() as FeeRecordDoc;
      const computed = computeFeeRecordStatus({
        totalPayable: r.totalPayable,
        paidAmount: r.paidAmount,
        pendingVerificationAmount: r.pendingVerificationAmount,
        dueDate: r.dueDate,
        todayIso,
        isWaived: r.status === "waived",
      });
      return { ...r, ...computed };
    })
    .sort((a, b) => b.feePeriod.localeCompare(a.feePeriod));

  const payments = paymentsSnap.docs
    .map((d) => d.data() as FeePaymentDoc)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return { records, payments };
}

export async function recordFeePayment(params: {
  tenantId: string;
  feeRecordId: string;
  amount: number;
  paymentDate: string;
  method: PaymentMethod;
  referenceNumber: string;
  installmentIndex: number | null;
  remarks: string;
  recordedBy: string;
  recordedByName: string;
  recordedByRole: "institution_admin" | "teacher";
}): Promise<FeePaymentDoc> {
  const settingsRef = doc(firestoreDb, "fee_settings", params.tenantId);
  const recordRef = doc(firestoreDb, "fee_records", params.feeRecordId);
  const paymentRef = doc(collection(firestoreDb, "fee_payments"));

  const now = new Date().toISOString();
  const todayIso = now.slice(0, 10);

  return runTransaction(firestoreDb, async (tx) => {
    const [settingsSnap, recordSnap] = await Promise.all([
      tx.get(settingsRef),
      tx.get(recordRef),
    ]);

    if (!recordSnap.exists()) {
      throw new Error("Fee record not found.");
    }

    const record = recordSnap.data() as FeeRecordDoc;
    if (record.tenantId !== params.tenantId) {
      throw new Error("Cross-institution access denied.");
    }

    const settings: FeeSettingsDoc = settingsSnap.exists()
      ? (settingsSnap.data() as FeeSettingsDoc)
      : {
          tenantId: params.tenantId,
          requireTeacherPaymentVerification: true,
          excessPaymentPolicy: "reject",
          receiptPrefix: "RCPT",
          nextReceiptSeq: 1,
          updatedAt: now,
        };

    const validation = validateAndApplyPaymentAmount({
      requestedAmount: params.amount,
      currentBalance: record.balanceAmount,
      policy: settings.excessPaymentPolicy,
    });

    if (!validation.valid) {
      throw new Error(validation.error || "Invalid payment amount.");
    }

    const appliedAmount = validation.appliedAmount;
    const needsVerification =
      params.recordedByRole === "teacher" &&
      settings.requireTeacherPaymentVerification;

    const paymentStatus: PaymentStatus = needsVerification
      ? "pending_verification"
      : "verified";

    const nextSeq = settings.nextReceiptSeq || 1;
    const receiptNumber = formatReceiptNumber(settings.receiptPrefix, nextSeq);

    const newPaidAmount = needsVerification
      ? record.paidAmount
      : roundCurrency(record.paidAmount + appliedAmount);
    const newPendingVerAmount = needsVerification
      ? roundCurrency(record.pendingVerificationAmount + appliedAmount)
      : record.pendingVerificationAmount;

    const updatedInstallments = allocateInstallmentPayments(
      record.installments,
      newPaidAmount
    );

    const { balanceAmount, status } = computeFeeRecordStatus({
      totalPayable: record.totalPayable,
      paidAmount: newPaidAmount,
      pendingVerificationAmount: newPendingVerAmount,
      dueDate: record.dueDate,
      todayIso,
    });

    const paymentDoc: FeePaymentDoc = {
      id: paymentRef.id,
      tenantId: params.tenantId,
      feeRecordId: record.id,
      studentId: record.studentId,
      studentName: record.studentName,
      rollNumber: record.rollNumber,
      classId: record.classId,
      className: record.className,
      feePeriod: record.feePeriod,
      planName: record.planName,
      installmentIndex: params.installmentIndex,
      amount: appliedAmount,
      paymentDate: params.paymentDate,
      method: params.method,
      referenceNumber: params.referenceNumber.trim(),
      recordedBy: params.recordedBy,
      recordedByName: params.recordedByName,
      recordedByRole: params.recordedByRole,
      status: paymentStatus,
      verifiedBy: needsVerification ? null : params.recordedBy,
      verifiedByName: needsVerification ? null : params.recordedByName,
      verifiedAt: needsVerification ? null : now,
      rejectionReason: "",
      receiptNumber,
      remarks: params.remarks.trim(),
      createdAt: now,
    };

    if (!settingsSnap.exists()) {
      tx.set(settingsRef, { ...settings, nextReceiptSeq: nextSeq + 1, updatedAt: now });
    } else {
      tx.update(settingsRef, { nextReceiptSeq: nextSeq + 1, updatedAt: now });
    }

    tx.set(paymentRef, paymentDoc);
    tx.update(recordRef, {
      paidAmount: newPaidAmount,
      pendingVerificationAmount: newPendingVerAmount,
      balanceAmount,
      status,
      installments: updatedInstallments,
      updatedAt: now,
    });

    return paymentDoc;
  });
}

export async function verifyOrRejectPayment(params: {
  tenantId: string;
  paymentId: string;
  action: "verify" | "reject";
  rejectionReason?: string;
  adminUid: string;
  adminName: string;
}) {
  const paymentRef = doc(firestoreDb, "fee_payments", params.paymentId);
  const now = new Date().toISOString();
  const todayIso = now.slice(0, 10);

  await runTransaction(firestoreDb, async (tx) => {
    const paySnap = await tx.get(paymentRef);
    if (!paySnap.exists()) throw new Error("Payment not found.");
    const payment = paySnap.data() as FeePaymentDoc;

    if (payment.tenantId !== params.tenantId) {
      throw new Error("Cross-institution access denied.");
    }
    if (payment.status !== "pending_verification") {
      throw new Error("Only pending verification payments can be reviewed.");
    }

    const recordRef = doc(firestoreDb, "fee_records", payment.feeRecordId);
    const recSnap = await tx.get(recordRef);
    if (!recSnap.exists()) throw new Error("Associated fee record not found.");
    const record = recSnap.data() as FeeRecordDoc;

    const nextPendingVer = Math.max(
      0,
      roundCurrency(record.pendingVerificationAmount - payment.amount)
    );

    if (params.action === "verify") {
      if (payment.amount > record.balanceAmount) {
        throw new Error("Verifying this payment would exceed the remaining balance.");
      }
      const nextPaid = roundCurrency(record.paidAmount + payment.amount);
      const updatedInstallments = allocateInstallmentPayments(
        record.installments,
        nextPaid
      );
      const { balanceAmount, status } = computeFeeRecordStatus({
        totalPayable: record.totalPayable,
        paidAmount: nextPaid,
        pendingVerificationAmount: nextPendingVer,
        dueDate: record.dueDate,
        todayIso,
      });

      tx.update(paymentRef, {
        status: "verified",
        verifiedBy: params.adminUid,
        verifiedByName: params.adminName,
        verifiedAt: now,
      });
      tx.update(recordRef, {
        paidAmount: nextPaid,
        pendingVerificationAmount: nextPendingVer,
        balanceAmount,
        status,
        installments: updatedInstallments,
        updatedAt: now,
      });
    } else {
      const { balanceAmount, status } = computeFeeRecordStatus({
        totalPayable: record.totalPayable,
        paidAmount: record.paidAmount,
        pendingVerificationAmount: nextPendingVer,
        dueDate: record.dueDate,
        todayIso,
      });
      tx.update(paymentRef, {
        status: "rejected",
        verifiedBy: params.adminUid,
        verifiedByName: params.adminName,
        verifiedAt: now,
        rejectionReason: (params.rejectionReason || "Rejected by administrator").trim(),
      });
      tx.update(recordRef, {
        pendingVerificationAmount: nextPendingVer,
        balanceAmount,
        status,
        updatedAt: now,
      });
    }
  });
}

export async function reverseVerifiedPayment(params: {
  tenantId: string;
  paymentId: string;
  reason: string;
  adminUid: string;
  adminName: string;
}) {
  if (!params.reason || params.reason.trim().length < 3) {
    throw new Error("A clear reason (min 3 characters) is required for reversal.");
  }

  const paymentRef = doc(firestoreDb, "fee_payments", params.paymentId);
  const correctionRef = doc(collection(firestoreDb, "fee_corrections"));
  const now = new Date().toISOString();
  const todayIso = now.slice(0, 10);

  await runTransaction(firestoreDb, async (tx) => {
    const paySnap = await tx.get(paymentRef);
    if (!paySnap.exists()) throw new Error("Payment not found.");
    const payment = paySnap.data() as FeePaymentDoc;

    if (payment.tenantId !== params.tenantId) {
      throw new Error("Cross-institution access denied.");
    }
    if (payment.status !== "verified") {
      throw new Error("Only verified payments can be reversed.");
    }

    const recordRef = doc(firestoreDb, "fee_records", payment.feeRecordId);
    const recSnap = await tx.get(recordRef);
    if (!recSnap.exists()) throw new Error("Associated fee record not found.");
    const record = recSnap.data() as FeeRecordDoc;

    const nextPaid = Math.max(0, roundCurrency(record.paidAmount - payment.amount));
    const updatedInstallments = allocateInstallmentPayments(
      record.installments,
      nextPaid
    );
    const { balanceAmount, status } = computeFeeRecordStatus({
      totalPayable: record.totalPayable,
      paidAmount: nextPaid,
      pendingVerificationAmount: record.pendingVerificationAmount,
      dueDate: record.dueDate,
      todayIso,
    });

    const correctionDoc: FeeCorrectionDoc = {
      id: correctionRef.id,
      tenantId: params.tenantId,
      paymentId: payment.id,
      feeRecordId: record.id,
      studentId: payment.studentId,
      action: "reversal",
      originalAmount: payment.amount,
      correctedAmount: 0,
      reason: params.reason.trim(),
      performedBy: params.adminUid,
      performedByName: params.adminName,
      createdAt: now,
    };

    tx.set(correctionRef, correctionDoc);
    tx.update(paymentRef, { status: "reversed" });
    tx.update(recordRef, {
      paidAmount: nextPaid,
      balanceAmount,
      status,
      installments: updatedInstallments,
      updatedAt: now,
    });

    const auditRef = doc(collection(firestoreDb, "audit_logs"));
    tx.set(auditRef, {
      id: auditRef.id,
      tenantId: params.tenantId,
      action: "fee_reversal",
      actorUid: params.adminUid,
      actorName: params.adminName.trim().slice(0, 120),
      actorRole: "institution_admin",
      targetId: payment.id,
      targetLabel: `${record.studentName} (${payment.receiptNumber || payment.id})`,
      details: `Reversed ₹${payment.amount} payment. Reason: ${params.reason.trim().slice(0, 350)}`,
      createdAt: now,
    });
  });
}

export async function fetchFeeCorrections(tenantId: string): Promise<FeeCorrectionDoc[]> {
  const snap = await getDocs(
    query(collection(firestoreDb, "fee_corrections"), where("tenantId", "==", tenantId))
  );
  return snap.docs
    .map((d) => d.data() as FeeCorrectionDoc)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
