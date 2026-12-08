import type { AttendanceRecordDoc } from "./firestore-service.ts";

export interface ClassReportRow {
  classId: string;
  className: string;
  teacherName: string;
  studentCount: number;
  totalMarked: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
  attendanceRate: number;
}

export interface StudentReportRow {
  studentId: string;
  rollNumber: string;
  studentName: string;
  classId: string;
  className: string;
  totalMarked: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
  attendanceRate: number;
}

export function computeAttendancePercentage(
  present: number,
  late: number,
  total: number
): number {
  if (total <= 0) return 0;
  return Math.round(((present + late) / total) * 1000) / 10;
}

export function filterAttendanceByMonth(
  records: AttendanceRecordDoc[],
  yearMonth: string
): AttendanceRecordDoc[] {
  if (!yearMonth) return records;
  return records.filter((r) => r.date.startsWith(yearMonth));
}

export function buildClassAttendanceSummary(
  classes: Array<{ id: string; name: string; teacherName: string }>,
  students: Array<{ id: string; classId: string; status?: string }>,
  records: AttendanceRecordDoc[],
  yearMonth: string
): ClassReportRow[] {
  const scoped = filterAttendanceByMonth(records, yearMonth);

  return classes
    .map((cls) => {
      const classStudents = students.filter(
        (s) => s.classId === cls.id && s.status !== "inactive"
      );
      const classRecords = scoped.filter((r) => r.classId === cls.id);
      const present = classRecords.filter((r) => r.status === "present").length;
      const late = classRecords.filter((r) => r.status === "late").length;
      const absent = classRecords.filter((r) => r.status === "absent").length;
      const excused = classRecords.filter((r) => r.status === "excused").length;
      const totalMarked = classRecords.length;

      return {
        classId: cls.id,
        className: cls.name,
        teacherName: cls.teacherName,
        studentCount: classStudents.length,
        totalMarked,
        present,
        late,
        absent,
        excused,
        attendanceRate: computeAttendancePercentage(present, late, totalMarked),
      };
    })
    .sort((a, b) => a.className.localeCompare(b.className));
}

export function buildStudentAttendanceReport(
  classes: Array<{ id: string; name: string }>,
  students: Array<{
    id: string;
    rollNumber: string;
    name: string;
    classId: string;
    status?: string;
  }>,
  records: AttendanceRecordDoc[],
  yearMonth: string,
  classIdFilter = "all"
): StudentReportRow[] {
  const scoped = filterAttendanceByMonth(records, yearMonth);
  const classNames = new Map(classes.map((c) => [c.id, c.name]));

  return students
    .filter(
      (s) =>
        s.status !== "inactive" &&
        (classIdFilter === "all" || s.classId === classIdFilter)
    )
    .map((s) => {
      const stuRecords = scoped.filter((r) => r.studentId === s.id);
      const present = stuRecords.filter((r) => r.status === "present").length;
      const late = stuRecords.filter((r) => r.status === "late").length;
      const absent = stuRecords.filter((r) => r.status === "absent").length;
      const excused = stuRecords.filter((r) => r.status === "excused").length;
      const totalMarked = stuRecords.length;

      return {
        studentId: s.id,
        rollNumber: s.rollNumber,
        studentName: s.name,
        classId: s.classId,
        className: classNames.get(s.classId) || "Unassigned",
        totalMarked,
        present,
        late,
        absent,
        excused,
        attendanceRate: computeAttendancePercentage(present, late, totalMarked),
      };
    })
    .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildStudentAttendanceCsv(rows: StudentReportRow[]): string {
  const header = [
    "Roll No",
    "Student Name",
    "Class",
    "Total Marked",
    "Present",
    "Late",
    "Absent",
    "Excused",
    "Attendance %",
  ];
  const lines = [
    header.join(","),
    ...rows.map((r) =>
      [
        escapeCsvCell(r.rollNumber),
        escapeCsvCell(r.studentName),
        escapeCsvCell(r.className),
        r.totalMarked,
        r.present,
        r.late,
        r.absent,
        r.excused,
        `${r.attendanceRate}%`,
      ].join(",")
    ),
  ];
  return lines.join("\n");
}
