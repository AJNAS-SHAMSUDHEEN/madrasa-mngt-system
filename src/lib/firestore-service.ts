import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { firebaseAuth, firestoreDb, getSecondaryAuth } from "@/lib/firebase";
import {
  buildParentAuthEmail,
  isValidParentPin,
  normalizeParentMobile,
} from "@/lib/parent-auth";
import {
  buildHifzRecordId,
  computeHifzSummary,
  sanitizeHifzPages,
  type HifzProgressSummary,
  type HifzQuality,
  type HifzRecordDoc,
  type HifzTrackType,
} from "@/lib/hifz-logic";
import {
  filterAnnouncementsForParent,
  type AnnouncementAudience,
  type AnnouncementDoc,
  type AnnouncementPriority,
  type AnnouncementStatus,
} from "@/lib/announcement-logic";
import {
  buildExcusedAttendanceEntries,
  expandDateRange,
  type LeaveRequestDoc,
  type LeaveStatus,
} from "@/lib/leave-logic";
import {
  buildExamResultId,
  computeExamGrade,
  type ExamDoc,
  type ExamResultDoc,
  type ExamStatus,
} from "@/lib/exam-logic";
import {
  isValidTimeRange,
  type DayOfWeek,
  type TimetableSlotDoc,
} from "@/lib/timetable-logic";
import {
  type StaffLeaveRequestDoc,
  type StaffLeaveStatus,
  type StaffLeaveType,
} from "@/lib/staff-logic";
import {
  buildTarbiyahRecordId,
  computeTarbiyahSummary,
  sanitizePrayersCount,
  type BehaviourRating,
  type DuaStatus,
  type SalahStatus,
  type TarbiyahRecordDoc,
  type TarbiyahSummary,
} from "@/lib/tarbiyah-logic";
import {
  type AuditAction,
  type AuditLogDoc,
  type DpdpRequestDoc,
  type DpdpRequestStatus,
  type DpdpRequestType,
} from "@/lib/security-logic";

export type {
  AnnouncementAudience,
  AnnouncementDoc,
  AnnouncementPriority,
  AnnouncementStatus,
  AuditAction,
  AuditLogDoc,
  BehaviourRating,
  DayOfWeek,
  DpdpRequestDoc,
  DpdpRequestStatus,
  DpdpRequestType,
  DuaStatus,
  ExamDoc,
  ExamResultDoc,
  ExamStatus,
  HifzProgressSummary,
  HifzQuality,
  HifzRecordDoc,
  HifzTrackType,
  LeaveRequestDoc,
  LeaveStatus,
  SalahStatus,
  StaffLeaveRequestDoc,
  StaffLeaveStatus,
  StaffLeaveType,
  TarbiyahRecordDoc,
  TarbiyahSummary,
  TimetableSlotDoc,
};

export type UserRole =
  | "super_admin"
  | "institution_admin"
  | "teacher"
  | "parent"
  | "student";
export type AttendanceStatus = "present" | "absent" | "late" | "excused";

export interface AppUser {
  uid: string;
  tenantId: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  status: "active" | "suspended";
  createdAt: string;
}

export interface TenantDoc {
  id: string;
  name: string;
  slug: string;
  plan: "starter" | "pro" | "enterprise";
  status: "active" | "suspended";
  adminEmail: string;
  aggregateStats?: {
    studentCount: number;
    teacherCount: number;
    classCount: number;
  };
  createdAt: string;
}

export interface ClassDoc {
  id: string;
  tenantId: string;
  name: string;
  schedule: string;
  teacherId: string;
  teacherName: string;
  createdAt: string;
  studentCount?: number;
}

export interface StudentProfileDoc {
  id: string;
  tenantId: string;
  userId: string;
  parentUid: string;
  classId: string;
  className?: string;
  rollNumber: string;
  name: string;
  email: string;
  guardianName: string;
  guardianPhone: string;
  dateOfBirth: string;
  address: string;
  enrollmentDate: string;
  notes: string;
  status: "active" | "inactive";
  totalDays?: number;
  presentDays?: number;
  lateDays?: number;
  absentDays?: number;
  excusedDays?: number;
}

export interface ParentLinkDoc {
  id: string;
  tenantId: string;
  phone: string;
  parentUid: string;
  parentName: string;
  createdAt: string;
}

export interface AttendanceRecordDoc {
  id: string;
  tenantId: string;
  classId: string;
  className: string;
  studentId: string;
  date: string;
  status: AttendanceStatus;
  remarks: string;
  markedBy: string;
  markedByName: string;
  updatedAt: string;
}

export interface ActiveSession {
  user: AppUser;
  tenant: TenantDoc;
}

export function getRoleDashboardPath(role: UserRole): string {
  switch (role) {
    case "super_admin":
      return "/dashboard/super-admin";
    case "institution_admin":
      return "/dashboard/admin";
    case "teacher":
      return "/dashboard/teacher";
    case "parent":
    case "student":
      return "/dashboard/student";
  }
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function loadSessionForUid(uid: string): Promise<ActiveSession | null> {
  const userSnap = await getDoc(doc(firestoreDb, "users", uid));
  if (!userSnap.exists()) return null;
  const userData = userSnap.data() as AppUser;
  const user: AppUser = {
    ...userData,
    status: userData.status || "active",
  };

  const tenantSnap = await getDoc(doc(firestoreDb, "tenants", user.tenantId));
  if (!tenantSnap.exists()) return null;
  const tenant = tenantSnap.data() as TenantDoc;

  return { user, tenant };
}

export async function signInWithFirebase(
  email: string,
  password: string
): Promise<{ session: ActiveSession; redirectTo: string }> {
  const cred = await signInWithEmailAndPassword(
    firebaseAuth,
    email.trim().toLowerCase(),
    password
  );
  const session = await loadSessionForUid(cred.user.uid);
  if (!session) {
    await signOut(firebaseAuth);
    throw new Error("User profile not found in Firestore. Please contact your administrator.");
  }
  if (session.user.status === "suspended") {
    await signOut(firebaseAuth);
    throw new Error("Your user account has been suspended. Contact your administrator.");
  }
  if (session.user.role !== "super_admin" && session.tenant.status === "suspended") {
    await signOut(firebaseAuth);
    throw new Error("This institution workspace is currently suspended.");
  }
  return {
    session,
    redirectTo: getRoleDashboardPath(session.user.role),
  };
}

export async function signInParentWithPin(params: {
  institutionCode: string;
  mobile: string;
  pin: string;
}): Promise<{ session: ActiveSession; redirectTo: string }> {
  if (!isValidParentPin(params.pin)) {
    throw new Error("Please enter your 6-digit numeric PIN.");
  }
  const syntheticEmail = buildParentAuthEmail(params.institutionCode, params.mobile);
  if (!syntheticEmail) {
    throw new Error("Please enter a valid Institution Code and mobile number.");
  }

  const checkRes = await fetch("/api/auth/parent-pin-guard", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "check",
      institutionCode: params.institutionCode,
      mobile: params.mobile,
    }),
  }).catch(() => null);

  if (checkRes) {
    const checkJson = (await checkRes.json().catch(() => null)) as {
      allowed?: boolean;
      remainingSeconds?: number;
    } | null;
    if (checkJson && checkJson.allowed === false) {
      const mins = Math.max(1, Math.ceil((checkJson.remainingSeconds || 60) / 60));
      throw new Error(
        `Too many failed PIN attempts. Try again in ${mins} minute(s) or ask your Madrasa teacher to reset your PIN.`
      );
    }
  }

  try {
    const result = await signInWithFirebase(syntheticEmail, params.pin.trim());
    await fetch("/api/auth/parent-pin-guard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "reset",
        institutionCode: params.institutionCode,
        mobile: params.mobile,
      }),
    }).catch(() => null);
    return result;
  } catch (err) {
    const failRes = await fetch("/api/auth/parent-pin-guard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "record_failure",
        institutionCode: params.institutionCode,
        mobile: params.mobile,
      }),
    }).catch(() => null);

    if (failRes) {
      const failJson = (await failRes.json().catch(() => null)) as {
        allowed?: boolean;
        attemptsLeft?: number;
        remainingSeconds?: number;
      } | null;
      if (failJson && failJson.allowed === false) {
        const mins = Math.max(1, Math.ceil((failJson.remainingSeconds || 60) / 60));
        throw new Error(
          `Too many failed PIN attempts. Account locked for ${mins} minute(s).`
        );
      }
      if (failJson && typeof failJson.attemptsLeft === "number") {
        const baseMsg = err instanceof Error ? err.message : "Invalid PIN.";
        throw new Error(`${baseMsg} (${failJson.attemptsLeft} attempt(s) left)`);
      }
    }
    throw err;
  }
}

export async function sendFirebasePasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(firebaseAuth, email.trim().toLowerCase());
}

export async function signUpInstitutionWorkspace(params: {
  organizationName: string;
  name: string;
  email: string;
  password: string;
  plan: "starter" | "pro" | "enterprise";
}): Promise<{ tenant: TenantDoc; redirectTo: string }> {
  const email = params.email.trim().toLowerCase();
  const cred = await createUserWithEmailAndPassword(
    firebaseAuth,
    email,
    params.password
  );
  const uid = cred.user.uid;
  const tenantRef = doc(collection(firestoreDb, "tenants"));
  const tenantId = tenantRef.id;
  const now = new Date().toISOString();
  const slug = `${slugify(params.organizationName) || "academy"}-${tenantId.slice(0, 4)}`;

  const tenant: TenantDoc = {
    id: tenantId,
    name: params.organizationName.trim(),
    slug,
    plan: params.plan,
    status: "active",
    adminEmail: email,
    aggregateStats: { studentCount: 0, teacherCount: 0, classCount: 1 },
    createdAt: now,
  };

  const userDoc: AppUser = {
    uid,
    tenantId,
    name: params.name.trim(),
    email,
    role: "institution_admin",
    status: "active",
    createdAt: now,
  };

  const classRef = doc(collection(firestoreDb, "classes"));
  const defaultClass: ClassDoc = {
    id: classRef.id,
    tenantId,
    name: "General Class — Morning",
    schedule: "Mon–Fri • 09:00 AM",
    teacherId: uid,
    teacherName: params.name.trim(),
    createdAt: now,
  };

  await setDoc(tenantRef, tenant);
  await setDoc(doc(firestoreDb, "users", uid), userDoc);
  await setDoc(classRef, defaultClass);

  return { tenant, redirectTo: "/dashboard/admin" };
}

export async function signOutFirebase() {
  await signOut(firebaseAuth);
}

async function provisionAuthAccount(email: string, password: string): Promise<string> {
  const secondaryAuth = getSecondaryAuth();
  const cred = await createUserWithEmailAndPassword(
    secondaryAuth,
    email.trim().toLowerCase(),
    password
  );
  const uid = cred.user.uid;
  await signOut(secondaryAuth);
  return uid;
}

export async function fetchClasses(tenantId: string): Promise<ClassDoc[]> {
  const classSnap = await getDocs(
    query(collection(firestoreDb, "classes"), where("tenantId", "==", tenantId))
  );

  const counts: Record<string, number> = {};
  try {
    const studentSnap = await getDocs(
      query(
        collection(firestoreDb, "student_profiles"),
        where("tenantId", "==", tenantId)
      )
    );
    studentSnap.forEach((d) => {
      const data = d.data() as StudentProfileDoc;
      if (data.classId && data.status === "active") {
        counts[data.classId] = (counts[data.classId] || 0) + 1;
      }
    });
  } catch {
    // Teachers or unindexed projects may not read all tenant student_profiles;
    // still return the classes list cleanly.
  }

  return classSnap.docs
    .map((d) => {
      const c = d.data() as ClassDoc;
      return { ...c, studentCount: counts[c.id] || 0 };
    })
    .sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || ""));
}

export async function createClass(
  tenantId: string,
  params: { name: string; schedule: string; teacherId: string; teacherName: string }
): Promise<ClassDoc> {
  const ref = doc(collection(firestoreDb, "classes"));
  const cls: ClassDoc = {
    id: ref.id,
    tenantId,
    name: params.name.trim(),
    schedule: params.schedule.trim(),
    teacherId: params.teacherId,
    teacherName: params.teacherName,
    createdAt: new Date().toISOString(),
  };
  await setDoc(ref, cls);
  await updateDoc(doc(firestoreDb, "tenants", tenantId), {
    "aggregateStats.classCount": increment(1),
  }).catch(() => {});
  return cls;
}

export async function fetchStudents(
  tenantId: string,
  filters?: { classId?: string; search?: string; assignedClassIds?: string[] }
): Promise<StudentProfileDoc[]> {
  const classesSnap = await getDocs(
    query(collection(firestoreDb, "classes"), where("tenantId", "==", tenantId))
  );
  const classMap: Record<string, string> = {};
  classesSnap.forEach((d) => {
    const c = d.data() as ClassDoc;
    classMap[c.id] = c.name;
  });

  let studentDocs: StudentProfileDoc[] = [];
  let attendanceDocs: AttendanceRecordDoc[] = [];

  if (filters?.assignedClassIds) {
    for (const cId of filters.assignedClassIds) {
      const [sSnap, aSnap] = await Promise.all([
        getDocs(
          query(
            collection(firestoreDb, "student_profiles"),
            where("tenantId", "==", tenantId),
            where("classId", "==", cId)
          )
        ),
        getDocs(
          query(
            collection(firestoreDb, "attendance_records"),
            where("tenantId", "==", tenantId),
            where("classId", "==", cId)
          )
        ),
      ]);
      sSnap.forEach((d) => studentDocs.push(d.data() as StudentProfileDoc));
      aSnap.forEach((d) => attendanceDocs.push(d.data() as AttendanceRecordDoc));
    }
  } else {
    const [sSnap, aSnap] = await Promise.all([
      getDocs(
        query(collection(firestoreDb, "student_profiles"), where("tenantId", "==", tenantId))
      ),
      getDocs(
        query(collection(firestoreDb, "attendance_records"), where("tenantId", "==", tenantId))
      ),
    ]);
    studentDocs = sSnap.docs.map((d) => d.data() as StudentProfileDoc);
    attendanceDocs = aSnap.docs.map((d) => d.data() as AttendanceRecordDoc);
  }

  const statsMap: Record<
    string,
    { total: number; present: number; late: number; absent: number; excused: number }
  > = {};
  for (const r of attendanceDocs) {
    if (!statsMap[r.studentId]) {
      statsMap[r.studentId] = { total: 0, present: 0, late: 0, absent: 0, excused: 0 };
    }
    statsMap[r.studentId].total++;
    statsMap[r.studentId][r.status]++;
  }

  let list = studentDocs.map((s) => {
    const st = statsMap[s.id] || { total: 0, present: 0, late: 0, absent: 0, excused: 0 };
    return {
      ...s,
      className: s.classId ? classMap[s.classId] || "" : "",
      totalDays: st.total,
      presentDays: st.present,
      lateDays: st.late,
      absentDays: st.absent,
      excusedDays: st.excused,
    };
  });

  if (filters?.classId) {
    list = list.filter((s) => s.classId === filters.classId);
  }
  if (filters?.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    list = list.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.rollNumber.toLowerCase().includes(q) ||
        s.guardianPhone.toLowerCase().includes(q)
    );
  }

  return list.sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
}

export async function createStudent(
  tenantId: string,
  tenantSlug: string,
  params: {
    name: string;
    email?: string;
    rollNumber: string;
    classId: string;
    guardianName: string;
    guardianPhone: string;
    parentPin?: string;
    dateOfBirth: string;
    address: string;
    notes: string;
  }
): Promise<{ profile: StudentProfileDoc; parentCreated: boolean }> {
  const normalizedPhone = normalizeParentMobile(params.guardianPhone);
  const now = new Date().toISOString();
  let parentUid = "";
  let parentCreated = false;

  if (normalizedPhone) {
    const linkId = `${tenantId}_${normalizedPhone}`;
    const linkRef = doc(firestoreDb, "parent_links", linkId);
    const existingLink = await getDoc(linkRef);

    if (existingLink.exists()) {
      parentUid = (existingLink.data() as ParentLinkDoc).parentUid;
    } else {
      const pin = (params.parentPin || "").trim();
      if (!isValidParentPin(pin)) {
        throw new Error(
          "Please set a 6-digit numeric Parent PIN for this new guardian mobile number."
        );
      }
      const syntheticEmail = buildParentAuthEmail(tenantSlug, normalizedPhone);
      if (!syntheticEmail) {
        throw new Error("Invalid guardian mobile number.");
      }

      parentUid = await provisionAuthAccount(syntheticEmail, pin);
      parentCreated = true;

      const parentUser: AppUser = {
        uid: parentUid,
        tenantId,
        name: params.guardianName.trim() || "Parent / Guardian",
        email: syntheticEmail,
        phone: normalizedPhone,
        role: "parent",
        status: "active",
        createdAt: now,
      };
      const parentLink: ParentLinkDoc = {
        id: linkId,
        tenantId,
        phone: normalizedPhone,
        parentUid,
        parentName: params.guardianName.trim() || "Parent / Guardian",
        createdAt: now,
      };

      await setDoc(doc(firestoreDb, "users", parentUid), parentUser);
      await setDoc(linkRef, parentLink);
    }
  }

  const profileRef = doc(collection(firestoreDb, "student_profiles"));
  const profile: StudentProfileDoc = {
    id: profileRef.id,
    tenantId,
    userId: "",
    parentUid,
    classId: params.classId || "",
    rollNumber: params.rollNumber.trim(),
    name: params.name.trim(),
    email: (params.email || "").trim().toLowerCase(),
    guardianName: params.guardianName.trim(),
    guardianPhone: params.guardianPhone.trim(),
    dateOfBirth: params.dateOfBirth.trim(),
    address: params.address.trim(),
    enrollmentDate: now.slice(0, 10),
    notes: params.notes.trim(),
    status: "active",
  };

  await setDoc(profileRef, profile);
  await updateDoc(doc(firestoreDb, "tenants", tenantId), {
    "aggregateStats.studentCount": increment(1),
  }).catch(() => {});

  return { profile, parentCreated };
}

export async function fetchStudentAttendanceHistory(
  tenantId: string,
  studentId: string
): Promise<AttendanceRecordDoc[]> {
  const snap = await getDocs(
    query(
      collection(firestoreDb, "attendance_records"),
      where("tenantId", "==", tenantId),
      where("studentId", "==", studentId)
    )
  );
  return snap.docs
    .map((d) => d.data() as AttendanceRecordDoc)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function updateStudentProfile(
  studentId: string,
  patch: Partial<StudentProfileDoc>
) {
  await updateDoc(doc(firestoreDb, "student_profiles", studentId), patch);
}

export async function fetchAttendanceRoster(
  tenantId: string,
  classId: string,
  date: string
): Promise<
  Array<{
    studentId: string;
    rollNumber: string;
    name: string;
    email: string;
    attendanceStatus: AttendanceStatus | null;
    remarks: string;
  }>
> {
  const [studentsSnap, recordsSnap] = await Promise.all([
    getDocs(
      query(
        collection(firestoreDb, "student_profiles"),
        where("tenantId", "==", tenantId),
        where("classId", "==", classId),
        where("status", "==", "active")
      )
    ),
    getDocs(
      query(
        collection(firestoreDb, "attendance_records"),
        where("tenantId", "==", tenantId),
        where("classId", "==", classId),
        where("date", "==", date)
      )
    ),
  ]);

  const recordByStudent: Record<string, AttendanceRecordDoc> = {};
  recordsSnap.forEach((d) => {
    const r = d.data() as AttendanceRecordDoc;
    recordByStudent[r.studentId] = r;
  });

  return studentsSnap.docs
    .map((d) => {
      const s = d.data() as StudentProfileDoc;
      const rec = recordByStudent[s.id];
      return {
        studentId: s.id,
        rollNumber: s.rollNumber,
        name: s.name,
        email: s.email,
        attendanceStatus: rec ? rec.status : null,
        remarks: rec ? rec.remarks : "",
      };
    })
    .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
}

export async function saveAttendanceRoster(params: {
  tenantId: string;
  classId: string;
  className: string;
  date: string;
  markedBy: string;
  markedByName: string;
  entries: Array<{ studentId: string; status: AttendanceStatus; remarks: string }>;
}) {
  const batch = writeBatch(firestoreDb);
  const now = new Date().toISOString();

  for (const entry of params.entries) {
    const recordId = `${params.tenantId}_${params.classId}_${entry.studentId}_${params.date}`;
    const ref = doc(firestoreDb, "attendance_records", recordId);
    const docData: AttendanceRecordDoc = {
      id: recordId,
      tenantId: params.tenantId,
      classId: params.classId,
      className: params.className,
      studentId: entry.studentId,
      date: params.date,
      status: entry.status,
      remarks: entry.remarks.trim(),
      markedBy: params.markedBy,
      markedByName: params.markedByName,
      updatedAt: now,
    };
    batch.set(ref, docData, { merge: true });
  }

  await batch.commit();
  return params.entries.length;
}

export interface ChildPortalData {
  profile: StudentProfileDoc;
  classInfo: ClassDoc | null;
  summary: {
    total: number;
    present: number;
    late: number;
    absent: number;
    excused: number;
    attendanceRate: number;
  };
  records: AttendanceRecordDoc[];
  hifzSummary: HifzProgressSummary;
  hifzRecords: HifzRecordDoc[];
  tarbiyahSummary: TarbiyahSummary;
  tarbiyahRecords: TarbiyahRecordDoc[];
}

export async function fetchStudentHifzHistory(
  tenantId: string,
  studentId: string
): Promise<HifzRecordDoc[]> {
  const snap = await getDocs(
    query(
      collection(firestoreDb, "hifz_records"),
      where("tenantId", "==", tenantId),
      where("studentId", "==", studentId)
    )
  );
  return snap.docs
    .map((d) => d.data() as HifzRecordDoc)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function fetchHifzRoster(
  tenantId: string,
  classId: string,
  date: string
): Promise<
  Array<{
    studentId: string;
    rollNumber: string;
    name: string;
    record: HifzRecordDoc | null;
  }>
> {
  const [studentsSnap, recordsSnap] = await Promise.all([
    getDocs(
      query(
        collection(firestoreDb, "student_profiles"),
        where("tenantId", "==", tenantId),
        where("classId", "==", classId),
        where("status", "==", "active")
      )
    ),
    getDocs(
      query(
        collection(firestoreDb, "hifz_records"),
        where("tenantId", "==", tenantId),
        where("classId", "==", classId),
        where("date", "==", date)
      )
    ),
  ]);

  const recordByStudent: Record<string, HifzRecordDoc> = {};
  recordsSnap.forEach((d) => {
    const r = d.data() as HifzRecordDoc;
    recordByStudent[r.studentId] = r;
  });

  return studentsSnap.docs
    .map((d) => {
      const s = d.data() as StudentProfileDoc;
      return {
        studentId: s.id,
        rollNumber: s.rollNumber,
        name: s.name,
        record: recordByStudent[s.id] ?? null,
      };
    })
    .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
}

export async function saveHifzRoster(params: {
  tenantId: string;
  classId: string;
  className: string;
  date: string;
  markedBy: string;
  markedByName: string;
  entries: Array<{
    studentId: string;
    studentName: string;
    trackType: HifzTrackType;
    sabaq: string;
    sabqi: string;
    manzil: string;
    pages: number;
    quality: HifzQuality;
    remarks: string;
  }>;
}) {
  const batch = writeBatch(firestoreDb);
  const now = new Date().toISOString();

  for (const entry of params.entries) {
    const recordId = buildHifzRecordId(
      params.tenantId,
      params.classId,
      entry.studentId,
      params.date
    );
    const ref = doc(firestoreDb, "hifz_records", recordId);
    const docData: HifzRecordDoc = {
      id: recordId,
      tenantId: params.tenantId,
      classId: params.classId,
      className: params.className,
      studentId: entry.studentId,
      studentName: entry.studentName.trim(),
      date: params.date,
      trackType: entry.trackType,
      sabaq: entry.sabaq.trim().slice(0, 200),
      sabqi: entry.sabqi.trim().slice(0, 200),
      manzil: entry.manzil.trim().slice(0, 200),
      pages: sanitizeHifzPages(entry.pages),
      quality: entry.quality,
      remarks: entry.remarks.trim().slice(0, 500),
      markedBy: params.markedBy,
      markedByName: params.markedByName,
      updatedAt: now,
    };
    batch.set(ref, docData, { merge: true });
  }

  await batch.commit();
  return params.entries.length;
}

export async function fetchParentChildrenPortal(
  tenantId: string,
  uid: string,
  role: UserRole
): Promise<ChildPortalData[]> {
  let profiles: StudentProfileDoc[] = [];

  if (role === "parent") {
    const snap = await getDocs(
      query(
        collection(firestoreDb, "student_profiles"),
        where("tenantId", "==", tenantId),
        where("parentUid", "==", uid)
      )
    );
    profiles = snap.docs.map((d) => d.data() as StudentProfileDoc);
  } else {
    const profileSnap = await getDoc(doc(firestoreDb, "student_profiles", uid));
    if (profileSnap.exists()) {
      profiles = [profileSnap.data() as StudentProfileDoc];
    }
  }

  const results: ChildPortalData[] = [];
  for (const profile of profiles) {
    let classInfo: ClassDoc | null = null;
    if (profile.classId) {
      const classSnap = await getDoc(doc(firestoreDb, "classes", profile.classId));
      if (classSnap.exists()) {
        classInfo = classSnap.data() as ClassDoc;
      }
    }
    const [records, hifzRecords, tarbiyahRecords] = await Promise.all([
      fetchStudentAttendanceHistory(tenantId, profile.id),
      fetchStudentHifzHistory(tenantId, profile.id),
      fetchStudentTarbiyahHistory(tenantId, profile.id),
    ]);
    const hifzSummary = computeHifzSummary(hifzRecords);
    const tarbiyahSummary = computeTarbiyahSummary(tarbiyahRecords);
    const summary = {
      total: records.length,
      present: records.filter((r) => r.status === "present").length,
      late: records.filter((r) => r.status === "late").length,
      absent: records.filter((r) => r.status === "absent").length,
      excused: records.filter((r) => r.status === "excused").length,
      attendanceRate:
        records.length > 0
          ? Math.round(
              (records.filter((r) => r.status === "present" || r.status === "late").length /
                records.length) *
                100
            )
          : 100,
    };
    results.push({
      profile,
      classInfo,
      summary,
      records,
      hifzSummary,
      hifzRecords,
      tarbiyahSummary,
      tarbiyahRecords,
    });
  }

  return results;
}

export async function fetchInstitutionOverview(tenantId: string) {
  const [tenantSnap, usersSnap, classes, studentsSnap, attendanceSnap] =
    await Promise.all([
      getDoc(doc(firestoreDb, "tenants", tenantId)),
      getDocs(query(collection(firestoreDb, "users"), where("tenantId", "==", tenantId))),
      fetchClasses(tenantId),
      getDocs(
        query(
          collection(firestoreDb, "student_profiles"),
          where("tenantId", "==", tenantId)
        )
      ),
      getDocs(
        query(collection(firestoreDb, "attendance_records"), where("tenantId", "==", tenantId))
      ),
    ]);

  const tenant = tenantSnap.data() as TenantDoc;
  const teachers = usersSnap.docs
    .map((d) => d.data() as AppUser)
    .filter((u) => u.role === "teacher")
    .map((t) => ({
      ...t,
      classCount: classes.filter((c) => c.teacherId === t.uid).length,
    }));

  const attended = attendanceSnap.docs.filter((d) => {
    const st = (d.data() as AttendanceRecordDoc).status;
    return st === "present" || st === "late";
  }).length;

  const activeStudentsCount = studentsSnap.docs.filter(
    (d) => (d.data() as StudentProfileDoc).status === "active"
  ).length;

  return {
    tenant,
    teachers,
    classes,
    stats: {
      totalStudents: activeStudentsCount,
      totalTeachers: teachers.length,
      totalClasses: classes.length,
      totalRecords: attendanceSnap.size,
      attendedRecords: attended,
    },
  };
}

export async function createTeacherAccount(
  tenantId: string,
  params: { name: string; email: string; password?: string }
) {
  const email = params.email.trim().toLowerCase();
  const uid = await provisionAuthAccount(email, params.password?.trim() || "teacher123");
  const teacher: AppUser = {
    uid,
    tenantId,
    name: params.name.trim(),
    email,
    role: "teacher",
    status: "active",
    createdAt: new Date().toISOString(),
  };
  await setDoc(doc(firestoreDb, "users", uid), teacher);
  await updateDoc(doc(firestoreDb, "tenants", tenantId), {
    "aggregateStats.teacherCount": increment(1),
  }).catch(() => {});
  return teacher;
}

export async function updateTenantPlan(
  tenantId: string,
  plan: "starter" | "pro" | "enterprise"
) {
  await updateDoc(doc(firestoreDb, "tenants", tenantId), { plan });
}

/**
 * Super Admin reads ONLY institution metadata and aggregateStats — never individual
 * student profiles, teacher profiles, or attendance records.
 */
export async function fetchAllTenantsForSuperAdmin() {
  const tenantsSnap = await getDocs(collection(firestoreDb, "tenants"));

  const tenants = tenantsSnap.docs
    .map((d) => d.data() as TenantDoc)
    .filter((t) => t.slug !== "madrasathi-hq")
    .map((t) => ({
      ...t,
      studentCount: t.aggregateStats?.studentCount ?? 0,
      teacherCount: t.aggregateStats?.teacherCount ?? 0,
      classCount: t.aggregateStats?.classCount ?? 0,
      attendanceCount: 0,
    }));

  const summary = {
    totalTenants: tenants.length,
    activeTenants: tenants.filter((t) => t.status === "active").length,
    totalStudents: tenants.reduce((acc, t) => acc + t.studentCount, 0),
    totalAttendance: 0,
  };

  return { tenants, summary };
}

export async function updateTenantBySuperAdmin(
  tenantId: string,
  patch: Partial<Pick<TenantDoc, "plan" | "status">>
) {
  await updateDoc(doc(firestoreDb, "tenants", tenantId), patch);
}

/**
 * Building-stage Super Admin utility: deletes a Madrasa tenant and all of its
 * Firestore records in batches. Does not delete Firebase Auth login identities
 * (which requires Firebase Admin SDK).
 */
export async function deleteTenantAndAllData(tenantId: string): Promise<number> {
  if (!tenantId || tenantId === "madrasathi-hq") {
    throw new Error("Cannot delete the platform HQ tenant.");
  }

  const currentUser = firebaseAuth.currentUser;
  if (currentUser) {
    const idToken = await currentUser.getIdToken();
    const res = await fetch("/api/admin/delete-tenant", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ tenantId }),
    });
    if (res.ok) {
      const json = (await res.json()) as { deletedDocs?: number };
      return json.deletedDocs ?? 1;
    }
    if (res.status !== 503) {
      const errJson = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errJson.error || "Failed to delete Madrasa via Admin API.");
    }
  }

  // Fallback when server-side FIREBASE_SERVICE_ACCOUNT_KEY is not configured yet
  const tenantScopedCollections = [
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

  let deletedCount = 0;

  for (const colName of tenantScopedCollections) {
    try {
      const snap = await getDocs(
        query(collection(firestoreDb, colName), where("tenantId", "==", tenantId))
      );
      const docs = snap.docs;
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(firestoreDb);
        const chunk = docs.slice(i, i + 400);
        for (const d of chunk) {
          if (colName === "users" && (d.data() as AppUser).role === "super_admin") {
            continue;
          }
          batch.delete(d.ref);
          deletedCount++;
        }
        await batch.commit();
      }
    } catch {
      // Sub-collections restricted from super_admin client read require Admin SDK
    }
  }

  await deleteDoc(doc(firestoreDb, "fee_settings", tenantId)).catch(() => {});
  await deleteDoc(doc(firestoreDb, "tenants", tenantId));
  deletedCount++;

  return deletedCount;
}

export async function provisionTenantBySuperAdmin(params: {
  organizationName: string;
  adminName: string;
  adminEmail: string;
  password?: string;
  plan: "starter" | "pro" | "enterprise";
}) {
  const email = params.adminEmail.trim().toLowerCase();
  const uid = await provisionAuthAccount(email, params.password?.trim() || "admin1234");
  const tenantRef = doc(collection(firestoreDb, "tenants"));
  const tenantId = tenantRef.id;
  const now = new Date().toISOString();
  const slug = `${slugify(params.organizationName) || "academy"}-${tenantId.slice(0, 4)}`;

  const tenant: TenantDoc = {
    id: tenantId,
    name: params.organizationName.trim(),
    slug,
    plan: params.plan,
    status: "active",
    adminEmail: email,
    aggregateStats: { studentCount: 0, teacherCount: 0, classCount: 1 },
    createdAt: now,
  };

  const adminDoc: AppUser = {
    uid,
    tenantId,
    name: params.adminName.trim(),
    email,
    role: "institution_admin",
    status: "active",
    createdAt: now,
  };

  const classRef = doc(collection(firestoreDb, "classes"));
  const defaultClass: ClassDoc = {
    id: classRef.id,
    tenantId,
    name: "General Class — Morning",
    schedule: "Mon–Fri • 09:00 AM",
    teacherId: uid,
    teacherName: params.adminName.trim(),
    createdAt: now,
  };

  await setDoc(tenantRef, tenant);
  await setDoc(doc(firestoreDb, "users", uid), adminDoc);
  await setDoc(classRef, defaultClass);

  return tenant;
}

export async function createAnnouncement(params: {
  tenantId: string;
  title: string;
  body: string;
  audience: AnnouncementAudience;
  classId: string;
  className: string;
  priority: AnnouncementPriority;
  createdBy: string;
  createdByName: string;
  createdByRole: "institution_admin" | "teacher";
}): Promise<AnnouncementDoc> {
  const ref = doc(collection(firestoreDb, "announcements"));
  const docData: AnnouncementDoc = {
    id: ref.id,
    tenantId: params.tenantId,
    title: params.title.trim().slice(0, 160),
    body: params.body.trim().slice(0, 2000),
    audience: params.audience,
    classId: params.audience === "all" ? "" : params.classId,
    className: params.audience === "all" ? "" : params.className.trim().slice(0, 120),
    priority: params.priority,
    createdBy: params.createdBy,
    createdByName: params.createdByName.trim().slice(0, 120),
    createdByRole: params.createdByRole,
    status: "active",
    createdAt: new Date().toISOString(),
  };
  await setDoc(ref, docData);
  return docData;
}

export async function updateAnnouncementStatus(
  announcementId: string,
  status: AnnouncementStatus
) {
  await updateDoc(doc(firestoreDb, "announcements", announcementId), { status });
}

export async function fetchAllTenantAnnouncements(
  tenantId: string
): Promise<AnnouncementDoc[]> {
  const snap = await getDocs(
    query(
      collection(firestoreDb, "announcements"),
      where("tenantId", "==", tenantId)
    )
  );
  return snap.docs
    .map((d) => d.data() as AnnouncementDoc)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function fetchTeacherAnnouncements(
  tenantId: string,
  teacherClassIds: string[]
): Promise<AnnouncementDoc[]> {
  const queries = [
    getDocs(
      query(
        collection(firestoreDb, "announcements"),
        where("tenantId", "==", tenantId),
        where("audience", "==", "all")
      )
    ),
    ...teacherClassIds.filter(Boolean).map((classId) =>
      getDocs(
        query(
          collection(firestoreDb, "announcements"),
          where("tenantId", "==", tenantId),
          where("classId", "==", classId),
          where("status", "==", "active")
        )
      )
    ),
  ];

  const snapshots = await Promise.all(queries);
  const byId = new Map<string, AnnouncementDoc>();
  for (const snap of snapshots) {
    for (const d of snap.docs) {
      const item = d.data() as AnnouncementDoc;
      if (item.status === "active") {
        byId.set(item.id, item);
      }
    }
  }
  return Array.from(byId.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

export async function fetchParentAnnouncements(
  tenantId: string,
  childClassIds: string[]
): Promise<AnnouncementDoc[]> {
  const snap = await getDocs(
    query(
      collection(firestoreDb, "announcements"),
      where("tenantId", "==", tenantId),
      where("status", "==", "active")
    )
  );
  const allActive = snap.docs.map((d) => d.data() as AnnouncementDoc);
  return filterAnnouncementsForParent(allActive, childClassIds);
}

export async function submitLeaveRequest(params: {
  tenantId: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  classId: string;
  className: string;
  parentUid: string;
  parentName: string;
  fromDate: string;
  toDate: string;
  reason: string;
}): Promise<LeaveRequestDoc> {
  // Validate date range & max 30-day cap before writing
  expandDateRange(params.fromDate, params.toDate);
  const cleanReason = params.reason.trim().slice(0, 500);
  if (!cleanReason) {
    throw new Error("Please enter a reason for the leave request.");
  }

  const ref = doc(collection(firestoreDb, "leave_requests"));
  const docData: LeaveRequestDoc = {
    id: ref.id,
    tenantId: params.tenantId,
    studentId: params.studentId,
    studentName: params.studentName.trim().slice(0, 120),
    rollNumber: params.rollNumber.trim().slice(0, 40),
    classId: params.classId,
    className: params.className.trim().slice(0, 120),
    parentUid: params.parentUid,
    parentName: params.parentName.trim().slice(0, 120),
    fromDate: params.fromDate,
    toDate: params.toDate,
    reason: cleanReason,
    status: "pending",
    reviewedBy: "",
    reviewedByName: "",
    reviewNotes: "",
    reviewedAt: "",
    createdAt: new Date().toISOString(),
  };
  await setDoc(ref, docData);
  return docData;
}

export async function fetchParentLeaveRequests(
  tenantId: string,
  parentUid: string
): Promise<LeaveRequestDoc[]> {
  const snap = await getDocs(
    query(
      collection(firestoreDb, "leave_requests"),
      where("tenantId", "==", tenantId),
      where("parentUid", "==", parentUid)
    )
  );
  return snap.docs
    .map((d) => d.data() as LeaveRequestDoc)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function fetchTeacherLeaveRequests(
  tenantId: string,
  teacherClassIds: string[]
): Promise<LeaveRequestDoc[]> {
  const cleanIds = teacherClassIds.filter(Boolean);
  if (cleanIds.length === 0) return [];
  const snapshots = await Promise.all(
    cleanIds.map((classId) =>
      getDocs(
        query(
          collection(firestoreDb, "leave_requests"),
          where("tenantId", "==", tenantId),
          where("classId", "==", classId)
        )
      )
    )
  );
  const byId = new Map<string, LeaveRequestDoc>();
  for (const snap of snapshots) {
    for (const d of snap.docs) {
      const item = d.data() as LeaveRequestDoc;
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

export async function fetchAllTenantLeaveRequests(
  tenantId: string
): Promise<LeaveRequestDoc[]> {
  const snap = await getDocs(
    query(
      collection(firestoreDb, "leave_requests"),
      where("tenantId", "==", tenantId)
    )
  );
  return snap.docs
    .map((d) => d.data() as LeaveRequestDoc)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function reviewLeaveRequest(params: {
  request: LeaveRequestDoc;
  status: "approved" | "rejected";
  reviewerUid: string;
  reviewerName: string;
  reviewNotes: string;
}): Promise<number> {
  const batch = writeBatch(firestoreDb);
  const now = new Date().toISOString();

  const leaveRef = doc(firestoreDb, "leave_requests", params.request.id);
  batch.update(leaveRef, {
    status: params.status,
    reviewedBy: params.reviewerUid,
    reviewedByName: params.reviewerName.trim().slice(0, 120),
    reviewNotes: params.reviewNotes.trim().slice(0, 500),
    reviewedAt: now,
  });

  let excusedCount = 0;
  if (params.status === "approved") {
    const entries = buildExcusedAttendanceEntries(
      params.request,
      params.reviewerUid,
      params.reviewerName,
      now
    );
    for (const entry of entries) {
      const attRef = doc(firestoreDb, "attendance_records", entry.id);
      batch.set(attRef, entry, { merge: true });
      excusedCount++;
    }
  }

  await batch.commit();
  return excusedCount;
}

export async function createExam(params: {
  tenantId: string;
  title: string;
  classId: string;
  className: string;
  examDate: string;
  subject: string;
  maxMarks: number;
  passMarks: number;
  createdBy: string;
  createdByName: string;
}): Promise<ExamDoc> {
  const maxMarks = Math.max(1, Math.min(1000, Number(params.maxMarks) || 100));
  const passMarks = Math.max(0, Math.min(maxMarks, Number(params.passMarks) || 0));

  const ref = doc(collection(firestoreDb, "exams"));
  const docData: ExamDoc = {
    id: ref.id,
    tenantId: params.tenantId,
    title: params.title.trim().slice(0, 120),
    classId: params.classId,
    className: params.className.trim().slice(0, 120),
    examDate: params.examDate,
    subject: params.subject.trim().slice(0, 120),
    maxMarks,
    passMarks,
    status: "scheduled",
    createdBy: params.createdBy,
    createdByName: params.createdByName.trim().slice(0, 120),
    createdAt: new Date().toISOString(),
  };
  await setDoc(ref, docData);
  return docData;
}

export async function updateExamStatus(examId: string, status: ExamStatus) {
  await updateDoc(doc(firestoreDb, "exams", examId), { status });
}

export async function fetchAllTenantExams(
  tenantId: string
): Promise<ExamDoc[]> {
  const snap = await getDocs(
    query(collection(firestoreDb, "exams"), where("tenantId", "==", tenantId))
  );
  return snap.docs
    .map((d) => d.data() as ExamDoc)
    .sort((a, b) => b.examDate.localeCompare(a.examDate));
}

export async function fetchTeacherExams(
  tenantId: string,
  teacherClassIds: string[]
): Promise<ExamDoc[]> {
  const cleanIds = teacherClassIds.filter(Boolean);
  if (cleanIds.length === 0) return [];
  const snapshots = await Promise.all(
    cleanIds.map((classId) =>
      getDocs(
        query(
          collection(firestoreDb, "exams"),
          where("tenantId", "==", tenantId),
          where("classId", "==", classId)
        )
      )
    )
  );
  const byId = new Map<string, ExamDoc>();
  for (const snap of snapshots) {
    for (const d of snap.docs) {
      const item = d.data() as ExamDoc;
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values()).sort((a, b) =>
    b.examDate.localeCompare(a.examDate)
  );
}

export async function fetchExamMarksRoster(
  tenantId: string,
  exam: ExamDoc
): Promise<
  Array<{
    studentId: string;
    rollNumber: string;
    name: string;
    result: ExamResultDoc | null;
  }>
> {
  const [studentsSnap, resultsSnap] = await Promise.all([
    getDocs(
      query(
        collection(firestoreDb, "student_profiles"),
        where("tenantId", "==", tenantId),
        where("classId", "==", exam.classId),
        where("status", "==", "active")
      )
    ),
    getDocs(
      query(
        collection(firestoreDb, "exam_results"),
        where("tenantId", "==", tenantId),
        where("examId", "==", exam.id)
      )
    ),
  ]);

  const byStudent: Record<string, ExamResultDoc> = {};
  resultsSnap.forEach((d) => {
    const r = d.data() as ExamResultDoc;
    byStudent[r.studentId] = r;
  });

  return studentsSnap.docs
    .map((d) => {
      const s = d.data() as StudentProfileDoc;
      return {
        studentId: s.id,
        rollNumber: s.rollNumber,
        name: s.name,
        result: byStudent[s.id] ?? null,
      };
    })
    .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
}

export async function saveExamMarksRoster(params: {
  tenantId: string;
  exam: ExamDoc;
  markedBy: string;
  markedByName: string;
  entries: Array<{
    studentId: string;
    studentName: string;
    rollNumber: string;
    marksObtained: number;
    isAbsent: boolean;
    remarks: string;
  }>;
}): Promise<number> {
  const batch = writeBatch(firestoreDb);
  const now = new Date().toISOString();

  for (const entry of params.entries) {
    const marksObtained = entry.isAbsent
      ? 0
      : Math.max(0, Math.min(params.exam.maxMarks, Number(entry.marksObtained) || 0));
    const grade = computeExamGrade(
      marksObtained,
      params.exam.maxMarks,
      params.exam.passMarks,
      entry.isAbsent
    );
    const resultId = buildExamResultId(
      params.tenantId,
      params.exam.id,
      entry.studentId
    );
    const ref = doc(firestoreDb, "exam_results", resultId);
    const docData: ExamResultDoc = {
      id: resultId,
      tenantId: params.tenantId,
      examId: params.exam.id,
      examTitle: params.exam.title,
      examDate: params.exam.examDate,
      subject: params.exam.subject,
      classId: params.exam.classId,
      className: params.exam.className,
      studentId: entry.studentId,
      studentName: entry.studentName.trim().slice(0, 120),
      rollNumber: entry.rollNumber.trim().slice(0, 40),
      marksObtained,
      maxMarks: params.exam.maxMarks,
      passMarks: params.exam.passMarks,
      grade,
      isAbsent: entry.isAbsent,
      remarks: entry.remarks.trim().slice(0, 500),
      markedBy: params.markedBy,
      markedByName: params.markedByName.trim().slice(0, 120),
      updatedAt: now,
    };
    batch.set(ref, docData, { merge: true });
  }

  await batch.commit();
  return params.entries.length;
}

export async function fetchStudentExamResults(
  tenantId: string,
  studentId: string
): Promise<ExamResultDoc[]> {
  const snap = await getDocs(
    query(
      collection(firestoreDb, "exam_results"),
      where("tenantId", "==", tenantId),
      where("studentId", "==", studentId)
    )
  );
  return snap.docs
    .map((d) => d.data() as ExamResultDoc)
    .sort((a, b) => b.examDate.localeCompare(a.examDate));
}

export async function createTimetableSlot(params: {
  tenantId: string;
  classId: string;
  className: string;
  teacherId: string;
  teacherName: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  subject: string;
  room: string;
}): Promise<TimetableSlotDoc> {
  if (!isValidTimeRange(params.startTime, params.endTime)) {
    throw new Error("End time must be after start time (HH:MM).");
  }
  const subject = params.subject.trim().slice(0, 120);
  if (!subject) {
    throw new Error("Subject is required.");
  }

  const ref = doc(collection(firestoreDb, "timetable_slots"));
  const docData: TimetableSlotDoc = {
    id: ref.id,
    tenantId: params.tenantId,
    classId: params.classId,
    className: params.className.trim().slice(0, 120),
    teacherId: params.teacherId,
    teacherName: params.teacherName.trim().slice(0, 120),
    dayOfWeek: params.dayOfWeek,
    startTime: params.startTime,
    endTime: params.endTime,
    subject,
    room: params.room.trim().slice(0, 60),
    createdAt: new Date().toISOString(),
  };
  await setDoc(ref, docData);
  return docData;
}

export async function deleteTimetableSlot(slotId: string): Promise<void> {
  await deleteDoc(doc(firestoreDb, "timetable_slots", slotId));
}

export async function fetchAllTenantTimetable(
  tenantId: string
): Promise<TimetableSlotDoc[]> {
  const snap = await getDocs(
    query(
      collection(firestoreDb, "timetable_slots"),
      where("tenantId", "==", tenantId)
    )
  );
  return snap.docs.map((d) => d.data() as TimetableSlotDoc);
}

export async function fetchTeacherTimetable(
  tenantId: string,
  teacherUid: string,
  teacherClassIds: string[]
): Promise<TimetableSlotDoc[]> {
  const queries = [
    getDocs(
      query(
        collection(firestoreDb, "timetable_slots"),
        where("tenantId", "==", tenantId),
        where("teacherId", "==", teacherUid)
      )
    ),
    ...teacherClassIds.filter(Boolean).map((classId) =>
      getDocs(
        query(
          collection(firestoreDb, "timetable_slots"),
          where("tenantId", "==", tenantId),
          where("classId", "==", classId)
        )
      )
    ),
  ];

  const snapshots = await Promise.all(queries);
  const byId = new Map<string, TimetableSlotDoc>();
  for (const snap of snapshots) {
    for (const d of snap.docs) {
      const slot = d.data() as TimetableSlotDoc;
      byId.set(slot.id, slot);
    }
  }
  return Array.from(byId.values());
}

export async function fetchClassTimetable(
  tenantId: string,
  classIds: string[]
): Promise<TimetableSlotDoc[]> {
  const cleanIds = classIds.filter(Boolean);
  if (cleanIds.length === 0) return [];
  const snapshots = await Promise.all(
    cleanIds.map((classId) =>
      getDocs(
        query(
          collection(firestoreDb, "timetable_slots"),
          where("tenantId", "==", tenantId),
          where("classId", "==", classId)
        )
      )
    )
  );
  const byId = new Map<string, TimetableSlotDoc>();
  for (const snap of snapshots) {
    for (const d of snap.docs) {
      const slot = d.data() as TimetableSlotDoc;
      byId.set(slot.id, slot);
    }
  }
  return Array.from(byId.values());
}

export async function fetchTenantTeachers(
  tenantId: string
): Promise<AppUser[]> {
  const snap = await getDocs(
    query(collection(firestoreDb, "users"), where("tenantId", "==", tenantId))
  );
  return snap.docs
    .map((d) => d.data() as AppUser)
    .filter(
      (u) =>
        u.status !== "suspended" &&
        (u.role === "teacher" || u.role === "institution_admin")
    )
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchAllTenantStaff(tenantId: string): Promise<AppUser[]> {
  const snap = await getDocs(
    query(collection(firestoreDb, "users"), where("tenantId", "==", tenantId))
  );
  return snap.docs
    .map((d) => d.data() as AppUser)
    .filter((u) => u.role === "teacher" || u.role === "institution_admin")
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function reassignClassTeacher(
  classId: string,
  teacherId: string,
  teacherName: string
): Promise<void> {
  await updateDoc(doc(firestoreDb, "classes", classId), {
    teacherId,
    teacherName: teacherName.trim().slice(0, 120),
  });
}

export async function submitStaffLeaveRequest(params: {
  tenantId: string;
  teacherId: string;
  teacherName: string;
  fromDate: string;
  toDate: string;
  leaveType: StaffLeaveType;
  reason: string;
}): Promise<StaffLeaveRequestDoc> {
  expandDateRange(params.fromDate, params.toDate);
  const cleanReason = params.reason.trim().slice(0, 500);
  if (!cleanReason) {
    throw new Error("Please enter a reason for the leave request.");
  }

  const ref = doc(collection(firestoreDb, "staff_leave_requests"));
  const docData: StaffLeaveRequestDoc = {
    id: ref.id,
    tenantId: params.tenantId,
    teacherId: params.teacherId,
    teacherName: params.teacherName.trim().slice(0, 120),
    fromDate: params.fromDate,
    toDate: params.toDate,
    leaveType: params.leaveType,
    reason: cleanReason,
    status: "pending",
    reviewedBy: "",
    reviewedByName: "",
    reviewNotes: "",
    reviewedAt: "",
    createdAt: new Date().toISOString(),
  };
  await setDoc(ref, docData);
  return docData;
}

export async function fetchMyStaffLeaveRequests(
  tenantId: string,
  teacherId: string
): Promise<StaffLeaveRequestDoc[]> {
  const snap = await getDocs(
    query(
      collection(firestoreDb, "staff_leave_requests"),
      where("tenantId", "==", tenantId),
      where("teacherId", "==", teacherId)
    )
  );
  return snap.docs
    .map((d) => d.data() as StaffLeaveRequestDoc)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function fetchAllStaffLeaveRequests(
  tenantId: string
): Promise<StaffLeaveRequestDoc[]> {
  const snap = await getDocs(
    query(
      collection(firestoreDb, "staff_leave_requests"),
      where("tenantId", "==", tenantId)
    )
  );
  return snap.docs
    .map((d) => d.data() as StaffLeaveRequestDoc)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function reviewStaffLeaveRequest(params: {
  requestId: string;
  status: "approved" | "rejected";
  reviewerUid: string;
  reviewerName: string;
  reviewNotes: string;
}): Promise<void> {
  await updateDoc(doc(firestoreDb, "staff_leave_requests", params.requestId), {
    status: params.status,
    reviewedBy: params.reviewerUid,
    reviewedByName: params.reviewerName.trim().slice(0, 120),
    reviewNotes: params.reviewNotes.trim().slice(0, 500),
    reviewedAt: new Date().toISOString(),
  });
}

export async function fetchStudentTarbiyahHistory(
  tenantId: string,
  studentId: string
): Promise<TarbiyahRecordDoc[]> {
  const snap = await getDocs(
    query(
      collection(firestoreDb, "tarbiyah_records"),
      where("tenantId", "==", tenantId),
      where("studentId", "==", studentId)
    )
  );
  return snap.docs
    .map((d) => d.data() as TarbiyahRecordDoc)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function fetchTarbiyahRoster(
  tenantId: string,
  classId: string,
  date: string
): Promise<
  Array<{
    studentId: string;
    rollNumber: string;
    name: string;
    record: TarbiyahRecordDoc | null;
  }>
> {
  const [studentsSnap, recordsSnap] = await Promise.all([
    getDocs(
      query(
        collection(firestoreDb, "student_profiles"),
        where("tenantId", "==", tenantId),
        where("classId", "==", classId),
        where("status", "==", "active")
      )
    ),
    getDocs(
      query(
        collection(firestoreDb, "tarbiyah_records"),
        where("tenantId", "==", tenantId),
        where("classId", "==", classId),
        where("date", "==", date)
      )
    ),
  ]);

  const byStudent: Record<string, TarbiyahRecordDoc> = {};
  recordsSnap.forEach((d) => {
    const r = d.data() as TarbiyahRecordDoc;
    byStudent[r.studentId] = r;
  });

  return studentsSnap.docs
    .map((d) => {
      const s = d.data() as StudentProfileDoc;
      return {
        studentId: s.id,
        rollNumber: s.rollNumber,
        name: s.name,
        record: byStudent[s.id] ?? null,
      };
    })
    .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
}

export async function saveTarbiyahRoster(params: {
  tenantId: string;
  classId: string;
  className: string;
  date: string;
  markedBy: string;
  markedByName: string;
  entries: Array<{
    studentId: string;
    studentName: string;
    salahStatus: SalahStatus;
    prayersCompleted: number;
    duaTopic: string;
    duaStatus: DuaStatus;
    behaviour: BehaviourRating;
    behaviourNote: string;
  }>;
}): Promise<number> {
  const batch = writeBatch(firestoreDb);
  const now = new Date().toISOString();

  for (const entry of params.entries) {
    const recordId = buildTarbiyahRecordId(
      params.tenantId,
      params.classId,
      entry.studentId,
      params.date
    );
    const ref = doc(firestoreDb, "tarbiyah_records", recordId);
    const docData: TarbiyahRecordDoc = {
      id: recordId,
      tenantId: params.tenantId,
      classId: params.classId,
      className: params.className,
      studentId: entry.studentId,
      studentName: entry.studentName.trim().slice(0, 120),
      date: params.date,
      salahStatus: entry.salahStatus,
      prayersCompleted: sanitizePrayersCount(entry.prayersCompleted),
      duaTopic: entry.duaTopic.trim().slice(0, 200),
      duaStatus: entry.duaStatus,
      behaviour: entry.behaviour,
      behaviourNote: entry.behaviourNote.trim().slice(0, 500),
      markedBy: params.markedBy,
      markedByName: params.markedByName.trim().slice(0, 120),
      updatedAt: now,
    };
    batch.set(ref, docData, { merge: true });
  }

  await batch.commit();
  return params.entries.length;
}

export async function fetchAllTenantAttendance(
  tenantId: string
): Promise<AttendanceRecordDoc[]> {
  const snap = await getDocs(
    query(
      collection(firestoreDb, "attendance_records"),
      where("tenantId", "==", tenantId)
    )
  );
  return snap.docs.map((d) => d.data() as AttendanceRecordDoc);
}

export async function fetchAuditLogs(tenantId: string): Promise<AuditLogDoc[]> {
  const snap = await getDocs(
    query(collection(firestoreDb, "audit_logs"), where("tenantId", "==", tenantId))
  );
  return snap.docs
    .map((d) => d.data() as AuditLogDoc)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function submitDpdpRequest(params: {
  tenantId: string;
  parentUid: string;
  parentName: string;
  studentId: string;
  studentName: string;
  requestType: DpdpRequestType;
  notes: string;
}): Promise<DpdpRequestDoc> {
  const batch = writeBatch(firestoreDb);
  const now = new Date().toISOString();

  const reqRef = doc(collection(firestoreDb, "dpdp_requests"));
  const reqDoc: DpdpRequestDoc = {
    id: reqRef.id,
    tenantId: params.tenantId,
    parentUid: params.parentUid,
    parentName: params.parentName.trim().slice(0, 120),
    studentId: params.studentId,
    studentName: params.studentName.trim().slice(0, 120),
    requestType: params.requestType,
    status: params.requestType === "consent" ? "granted" : "pending",
    notes: params.notes.trim().slice(0, 500),
    processedBy: params.requestType === "consent" ? params.parentUid : "",
    createdAt: now,
  };
  batch.set(reqRef, reqDoc);

  const auditRef = doc(collection(firestoreDb, "audit_logs"));
  batch.set(auditRef, {
    id: auditRef.id,
    tenantId: params.tenantId,
    action: params.requestType === "consent" ? "dpdp_consent" : "dpdp_erasure",
    actorUid: params.parentUid,
    actorName: params.parentName.trim().slice(0, 120),
    actorRole: "parent",
    targetId: params.studentId,
    targetLabel: params.studentName.trim().slice(0, 200),
    details:
      params.requestType === "consent"
        ? "Parental DPDP consent recorded."
        : `DPDP data erasure requested. ${params.notes.trim().slice(0, 300)}`,
    createdAt: now,
  });

  await batch.commit();
  return reqDoc;
}

export async function fetchParentDpdpRequests(
  tenantId: string,
  parentUid: string
): Promise<DpdpRequestDoc[]> {
  const snap = await getDocs(
    query(
      collection(firestoreDb, "dpdp_requests"),
      where("tenantId", "==", tenantId),
      where("parentUid", "==", parentUid)
    )
  );
  return snap.docs
    .map((d) => d.data() as DpdpRequestDoc)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function fetchAllDpdpRequests(
  tenantId: string
): Promise<DpdpRequestDoc[]> {
  const snap = await getDocs(
    query(
      collection(firestoreDb, "dpdp_requests"),
      where("tenantId", "==", tenantId)
    )
  );
  return snap.docs
    .map((d) => d.data() as DpdpRequestDoc)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function processDpdpRequest(params: {
  requestId: string;
  status: "completed" | "rejected";
  adminUid: string;
  notes: string;
}): Promise<void> {
  await updateDoc(doc(firestoreDb, "dpdp_requests", params.requestId), {
    status: params.status,
    processedBy: params.adminUid,
    notes: params.notes.trim().slice(0, 500),
  });
}
