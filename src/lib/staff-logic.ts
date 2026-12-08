export type StaffLeaveType = "casual" | "sick" | "emergency" | "other";
export type StaffLeaveStatus = "pending" | "approved" | "rejected";

export interface StaffLeaveRequestDoc {
  id: string;
  tenantId: string;
  teacherId: string;
  teacherName: string;
  fromDate: string;
  toDate: string;
  leaveType: StaffLeaveType;
  reason: string;
  status: StaffLeaveStatus;
  reviewedBy: string;
  reviewedByName: string;
  reviewNotes: string;
  reviewedAt: string;
  createdAt: string;
}

export interface StaffMemberLike {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  status?: "active" | "suspended";
}

export interface StaffClassLike {
  id: string;
  name: string;
  teacherId: string;
  schedule: string;
}

export interface StaffWorkloadSummary {
  uid: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  status: "active" | "suspended";
  assignedClasses: StaffClassLike[];
  assignedClassCount: number;
}

/**
 * Computes each staff member's assigned classes for the Admin Staff Management view.
 */
export function computeStaffWorkload(
  staff: StaffMemberLike[],
  classes: StaffClassLike[]
): StaffWorkloadSummary[] {
  const byTeacher = new Map<string, StaffClassLike[]>();
  for (const c of classes) {
    const list = byTeacher.get(c.teacherId) || [];
    list.push(c);
    byTeacher.set(c.teacherId, list);
  }

  return staff
    .map((member) => {
      const assignedClasses = byTeacher.get(member.uid) || [];
      return {
        uid: member.uid,
        name: member.name,
        email: member.email,
        phone: member.phone || "",
        role: member.role,
        status: member.status === "suspended" ? ("suspended" as const) : ("active" as const),
        assignedClasses,
        assignedClassCount: assignedClasses.length,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function countStaffLeaveSummary(requests: StaffLeaveRequestDoc[]) {
  let pending = 0;
  let approved = 0;
  let rejected = 0;
  for (const r of requests) {
    if (r.status === "pending") pending++;
    else if (r.status === "approved") approved++;
    else if (r.status === "rejected") rejected++;
  }
  return {
    total: requests.length,
    pending,
    approved,
    rejected,
  };
}
