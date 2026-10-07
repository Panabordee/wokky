import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { canManageUsers } from "@/lib/permissions";
import { displayName } from "@/lib/display-name";

// Excel export (spec section 12) — president/VP only.
// ?what=users → staff roster; ?what=tasks → task summary.

const YEAR_LABEL: Record<string, string> = { YEAR_1: "ปี 1", YEAR_2: "ปี 2", YEAR_3: "ปี 3", YEAR_4: "ปี 4" };
const ROLE_LABEL: Record<string, string> = {
  PRESIDENT: "admin",
  VICE_PRESIDENT: "admin",
  DEPT_HEAD: "หัวหน้าฝ่าย",
  DEPT_VICE_HEAD: "รองหัวหน้าฝ่าย",
  MEMBER: "สมาชิก",
};
const STATUS_LABEL: Record<string, string> = {
  TODO: "ยังไม่เริ่ม",
  IN_PROGRESS: "กำลังทำ",
  DONE: "เสร็จแล้ว",
};

function xlsxResponse(wb: XLSX.WorkBook, filename: string): NextResponse {
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(buf.length),
    },
  });
}

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session || session.user.deleted || !canManageUsers({ orgRole: session.user.orgRole, departmentIds: [], projectIds: [] })) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const what = req.nextUrl.searchParams.get("what") ?? "users";

  if (what === "meetings") {
    const meetings = await db.meeting.findMany({
      include: {
        departments: { include: { department: true } },
        createdBy: true,
      },
      orderBy: { meetingAt: "asc" },
    });
    const rows = meetings.map((m) => ({
      หัวข้อประชุม: m.title,
      วาระ: m.agenda ?? "",
      ขอบเขต: m.scope,
      ฝ่าย: m.departments.map((d) => d.department.name).join(", "),
      เริ่ม: m.meetingAt.toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" }),
      จบ: m.endTime ? m.endTime.toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" }) : "",
      สถานะ: m.cancelledAt ? "ยกเลิก" : "ตามกำหนด",
      โดย: m.createdBy.name,
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "ประชุม");
    return xlsxResponse(wb, `meetings-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  if (what === "issues") {
    const ISSUE_TAG = "🚩 [ปัญหา] ";
    const comments = await db.taskComment.findMany({
      where: { content: { startsWith: ISSUE_TAG } },
      include: { author: true, task: { include: { project: true } } },
      orderBy: { createdAt: "desc" },
    });
    const rows = comments.map((c) => ({
      งาน: c.task.title,
      โปรเจกต์: c.task.project?.name ?? "ทุกฝ่าย",
      ผู้แจ้ง: displayName(c.author),
      ปัญหา: c.content.slice(ISSUE_TAG.length),
      สถานะงาน: STATUS_LABEL[c.task.status] ?? c.task.status,
      แจ้งเมื่อ: c.createdAt.toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" }),
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "แจ้งปัญหา");
    return xlsxResponse(wb, `issues-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  if (what === "tasks") {
    const tasks = await db.task.findMany({
      include: { project: true },
      orderBy: [{ status: "asc" }, { deadline: "asc" }],
    });
    const rows = tasks.map((t) => ({
      ชื่องาน: t.title,
      โปรเจกต์: t.project?.name ?? "ทุกฝ่าย",
      สถานะ: STATUS_LABEL[t.status] ?? t.status,
      กำหนดส่ง: t.deadline ? t.deadline.toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" }) : "",
      สาธารณะ: t.isPublic ? "ใช่" : "",
      คำอธิบาย: t.description ?? "",
      สร้างเมื่อ: t.createdAt.toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" }),
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "งาน");
    return xlsxResponse(wb, `tasks-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  // default: users
  const users = await db.user.findMany({
    where: { deletedAt: null },
    include: { departments: { include: { department: true } } },
    orderBy: { createdAt: "asc" },
  });
  const rows = users.map((u) => ({
    ชื่อ: u.name,
    ชื่อเล่น: u.nickname ?? "",
    อีเมล: u.email,
    รหัสนักศึกษา: u.studentId ?? "",
    ชั้นปี: u.yearLevel ? YEAR_LABEL[u.yearLevel] ?? u.yearLevel : "",
    ตำแหน่ง: ROLE_LABEL[u.orgRole] ?? u.orgRole,
    ฝ่าย: u.departments
      .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
      .map((d) => d.department.name)
      .join(", "),
    สมัครเมื่อ: u.createdAt.toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" }),
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "รายชื่อ");
  return xlsxResponse(wb, `users-${new Date().toISOString().slice(0, 10)}.xlsx`);
}
