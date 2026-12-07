import { roundCurrency, type FeeRecordLike } from "./fee-logic.ts";

export interface ChildOverviewInput {
  studentId: string;
  studentName: string;
  rollNumber: string;
  className: string;
  attendanceRate: number;
  presentDays: number;
  totalDays: number;
  feeRecords: FeeRecordLike[];
}

export interface ChildFamilyBreakdown {
  studentId: string;
  studentName: string;
  rollNumber: string;
  className: string;
  attendanceRate: number;
  presentDays: number;
  totalDays: number;
  totalFee: number;
  totalPaid: number;
  totalBalance: number;
  hasOverdue: boolean;
}

export interface FamilySummary {
  childCount: number;
  overallAttendanceRate: number;
  totalFee: number;
  totalPaid: number;
  totalBalance: number;
  childrenWithOverdue: number;
  children: ChildFamilyBreakdown[];
}

export function computeFamilySummary(inputs: ChildOverviewInput[]): FamilySummary {
  const children: ChildFamilyBreakdown[] = inputs.map((c) => {
    const totalFee = roundCurrency(
      c.feeRecords.reduce(
        (sum, r) => sum + (r.status === "waived" ? 0 : r.totalPayable),
        0
      )
    );
    const totalPaid = roundCurrency(
      c.feeRecords.reduce((sum, r) => sum + r.paidAmount, 0)
    );
    const totalBalance = roundCurrency(
      c.feeRecords.reduce((sum, r) => sum + r.balanceAmount, 0)
    );
    const hasOverdue = c.feeRecords.some((r) => r.status === "overdue");

    return {
      studentId: c.studentId,
      studentName: c.studentName,
      rollNumber: c.rollNumber,
      className: c.className,
      attendanceRate: c.attendanceRate,
      presentDays: c.presentDays,
      totalDays: c.totalDays,
      totalFee,
      totalPaid,
      totalBalance,
      hasOverdue,
    };
  });

  const totalDaysAll = children.reduce((s, c) => s + c.totalDays, 0);
  const totalPresentAll = children.reduce((s, c) => s + c.presentDays, 0);
  const overallAttendanceRate =
    totalDaysAll > 0
      ? Math.round((totalPresentAll / totalDaysAll) * 100)
      : children.length > 0
      ? Math.round(
          children.reduce((s, c) => s + c.attendanceRate, 0) / children.length
        )
      : 100;

  return {
    childCount: children.length,
    overallAttendanceRate,
    totalFee: roundCurrency(children.reduce((s, c) => s + c.totalFee, 0)),
    totalPaid: roundCurrency(children.reduce((s, c) => s + c.totalPaid, 0)),
    totalBalance: roundCurrency(children.reduce((s, c) => s + c.totalBalance, 0)),
    childrenWithOverdue: children.filter((c) => c.hasOverdue).length,
    children,
  };
}
