import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { projectVisibility, taskVisibility, meetingVisibility, type VisibilityUser } from "@/lib/visibility";
import { verifyDiscordRequest, InteractionType, InteractionResponseType, EPHEMERAL_FLAG } from "@/lib/discord";

type InteractionOption = { name: string; value?: string | number | boolean; focused?: boolean };
type Interaction = {
  type: number;
  guild_id?: string;
  channel_id?: string;
  data?: { name?: string; options?: InteractionOption[]; custom_id?: string };
  // Present when invoked inside a server (guild); DMs use `user` instead —
  // Discord only ever sends one of the two.
  member?: { user?: { id?: string } };
  user?: { id?: string };
};

function reply(content: string, ephemeral = false) {
  return NextResponse.json({
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: { content, flags: ephemeral ? EPHEMERAL_FLAG : undefined },
  });
}

function discordUserId(interaction: Interaction): string | undefined {
  return interaction.member?.user?.id ?? interaction.user?.id;
}

// Data commands require a linked, active web account and share web visibility.
// Ephemeral delivery alone does not authorize a Discord caller. Shared-channel
// reminders contain ALL-scope meetings only.

function handleHelp() {
  return reply(
    [
      "โย่ว กวิ้นๆ 🔥 นี่คือคำสั่งที่มีตอนนี้จ้า:",
      "`/tasks project:<ชื่อ>` — งานค้างของโปรเจกต์ที่เลือก (พิมพ์แล้วเลือกจากลิสต์ได้เลย)",
      "`/tasks department:<ฝ่าย>` — งานค้างของทุกโปรเจกต์ที่ฝ่ายนั้นเกี่ยวข้อง (เลือกอย่างใดอย่างหนึ่งเท่านั้น ต้องเลือกก่อนนะ)",
      "`/meetings` — นัดประชุมที่กำลังจะถึง",
      "`/schedule [date]` — ปฏิทินที่จะถึง (งาน+ประชุม) ใส่วันที่ เช่น 2026-09-20 เพื่อดูวันนั้นเจาะจง",
      "`/link code:XXXXXX` — เชื่อมบัญชี Discord กับบัญชีเว็บ (เอารหัสจากหน้า /profile)",
      "`/help` — เปิดเมนูนี้อีกรอบ",
      "",
      "พร้อมปั่นงานให้เสมอจ้า กวิ้นๆ ✨",
    ].join("\n"),
    true,
  );
}

async function handleLinkCommand(interaction: Interaction) {
  const userId = discordUserId(interaction);
  if (!userId) return reply("อ้าวว หา Discord user id ไม่เจอเลยอ่ะ ลองใหม่อีกทีนะ กวิ้นๆ 💀", true);
  const code = String(interaction.data?.options?.find((o) => o.name === "code")?.value ?? "")
    .trim()
    .toUpperCase();
  if (!code) return reply("ใส่รหัสมาด้วยจ้า เช่น /link code:ABC123 (เอารหัสจากหน้า /profile บนเว็บ) กวิ้นๆ ✨", true);

  const record = await db.discordLinkCode.findUnique({ where: { code } });
  if (!record || record.expiresAt < new Date()) {
    return reply("อุ๊ยย รหัสนี้ใช้ไม่ได้แล้ว (ผิดหรือหมดอายุ) ไปสร้างรหัสใหม่ที่หน้า /profile บนเว็บนะ 💀", true);
  }

  await db.discordLink.upsert({
    where: { userId: record.userId },
    update: { discordUserId: userId },
    create: { userId: record.userId, discordUserId: userId },
  });
  await db.discordLinkCode.delete({ where: { code } });
  return reply("เชื่อมบัญชีเรียบร้อยแล้วจ้า กวิ้นๆ! 🔥✨ ต่อไป /tasks จะกรองเฉพาะงานของคุณให้อัตโนมัติ", true);
}

const TASK_STATUS_LABEL: Record<string, string> = { TODO: "ยังไม่เริ่ม", IN_PROGRESS: "กำลังทำ", DONE: "เสร็จแล้ว" };

function formatDateTime(d: Date): string {
  return d.toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" });
}

// Pseudo project id for "ทั่วไป / ไม่ผูกโปรเจกต์" (task.projectId === null) —
// offered as its own autocomplete choice alongside real projects.
const NO_PROJECT_VALUE = "__none__";

async function linkedViewer(interaction: Interaction): Promise<VisibilityUser | null> {
  const discordId = discordUserId(interaction);
  if (!discordId) return null;
  const link = await db.discordLink.findUnique({ where: { discordUserId: discordId }, include: { user: { include: { departments: true, projectMemberships: true } } } });
  if (!link || link.user.deletedAt) return null;
  return { id: link.user.id, orgRole: link.user.orgRole, departmentIds: link.user.departments.map(row => row.departmentId), projectIds: link.user.projectMemberships.map(row => row.projectId) };
}

async function handleTasksAutocomplete(interaction: Interaction) {
  const viewer = await linkedViewer(interaction);
  if (!viewer) return NextResponse.json({ type: InteractionResponseType.APPLICATION_COMMAND_AUTOCOMPLETE_RESULT, data: { choices: [] } });
  const focused = interaction.data?.options?.find((o) => o.focused);
  const query = String(focused?.value ?? "").trim();

  if (focused?.name === "department") {
    const departments = await db.department.findMany({
      where: query ? { name: { contains: query, mode: "insensitive" } } : {},
      orderBy: { name: "asc" },
      take: 25,
      select: { id: true, name: true },
    });
    return NextResponse.json({
      type: InteractionResponseType.APPLICATION_COMMAND_AUTOCOMPLETE_RESULT,
      data: { choices: departments.map((d) => ({ name: d.name.slice(0, 100), value: d.id })) },
    });
  }

  const projects = await db.project.findMany({
    where: { AND: [projectVisibility(viewer), query ? { name: { contains: query, mode: "insensitive" } } : {}] },
    orderBy: { name: "asc" },
    take: 24,
    select: { id: true, name: true },
  });

  const choices = [
    ...("ทั่วไป".includes(query) || "ไม่ผูกโปรเจกต์".includes(query) || !query
      ? [{ name: "ทั่วไป (ไม่ผูกโปรเจกต์)", value: NO_PROJECT_VALUE }]
      : []),
    ...projects.map((p) => ({ name: p.name.slice(0, 100), value: p.id })),
  ].slice(0, 25);

  return NextResponse.json({
    type: InteractionResponseType.APPLICATION_COMMAND_AUTOCOMPLETE_RESULT,
    data: { choices },
  });
}

async function handleTasksCommand(interaction: Interaction) {
  const viewer = await linkedViewer(interaction);
  if (!viewer) return reply("เชื่อมบัญชีด้วย /link ก่อนดูงานครับ", true);
  const projectOpt = String(interaction.data?.options?.find((o) => o.name === "project")?.value ?? "").trim();
  const departmentOpt = String(interaction.data?.options?.find((o) => o.name === "department")?.value ?? "").trim();

  if (!projectOpt && !departmentOpt) {
    return reply("ต้องเลือก project หรือ ฝ่ายก่อนนะ พิมพ์ /tasks แล้วเลือกจากลิสต์ที่ขึ้นมาได้เลยจ้า กวิ้นๆ 🗿", true);
  }
  if (projectOpt && departmentOpt) {
    return reply("เลือกทีละอย่างนะ จะ project หรือ ฝ่ายก็ได้ แต่ไม่เอาทั้งคู่จ้า กวิ้นๆ 🗿", true);
  }

  if (departmentOpt) {
    const department = await db.department.findUnique({ where: { id: departmentOpt } });
    if (!department) return reply("ไม่เจอฝ่ายนี้อ่ะ ลองพิมพ์ /tasks ใหม่แล้วเลือกจากลิสต์นะ กวิ้นๆ 💀", true);

    const requiredIn = await db.projectRequiredDepartment.findMany({
      where: { departmentId: department.id },
      select: { projectId: true },
    });
    const projectIds = requiredIn.map((r) => r.projectId);

    const tasks = await db.task.findMany({
      where: { AND: [taskVisibility(viewer), { status: { not: "DONE" }, projectId: { in: projectIds } }] },
      include: { project: true },
      orderBy: { deadline: "asc" },
      take: 15,
    });

    if (tasks.length === 0) {
      return reply(`เย้~ ฝ่าย "${department.name}" ไม่มีงานค้างในโปรเจกต์ไหนเลยจ้า กวิ้นๆ 🎉✨`, true);
    }
    const lines = tasks.map((task, i) => {
      const deadline = task.deadline ? ` (กำหนดส่ง ${formatDateTime(task.deadline)})` : "";
      return `${i + 1}. [${TASK_STATUS_LABEL[task.status]}] ${task.title} — ${task.project?.name ?? "?"}${deadline}`;
    });
    return reply([`นี่คืองานค้างของทุกโปรเจกต์ที่ฝ่าย "${department.name}" เกี่ยวข้องจ้า กวิ้นๆ 🔥`, ...lines].join("\n"), true);
  }

  const project = projectOpt === NO_PROJECT_VALUE ? null : await db.project.findFirst({ where: { AND: [{ id: projectOpt }, projectVisibility(viewer)] } });
  if (projectOpt !== NO_PROJECT_VALUE && !project) {
    return reply("ไม่เจอ project นี้อ่ะ ลองพิมพ์ /tasks ใหม่แล้วเลือกจากลิสต์นะ กวิ้นๆ 💀", true);
  }

  const tasks = await db.task.findMany({
    where: { AND: [taskVisibility(viewer), { status: { not: "DONE" }, projectId: project?.id ?? null }] },
    include: { project: true },
    orderBy: { deadline: "asc" },
    take: 15,
  });

  const projectLabel = project?.name ?? "ทั่วไป (ไม่ผูกโปรเจกต์)";
  if (tasks.length === 0) {
    return reply(`เย้~ โปรเจกต์ "${projectLabel}" ไม่มีงานค้างเลยจ้า กวิ้นๆ 🎉✨`, true);
  }

  const lines = tasks.map((task, i) => {
    const deadline = task.deadline ? ` (กำหนดส่ง ${formatDateTime(task.deadline)})` : "";
    return `${i + 1}. [${TASK_STATUS_LABEL[task.status]}] ${task.title}${deadline}`;
  });
  return reply([`นี่คืองานค้างของ "${projectLabel}" จ้า กวิ้นๆ 🔥`, ...lines].join("\n"), true);
}

async function handleMeetingsCommand(interaction: Interaction) {
  const viewer = await linkedViewer(interaction);
  if (!viewer) return reply("เชื่อมบัญชีด้วย /link ก่อนดูประชุมครับ", true);
  const meetings = await db.meeting.findMany({
    where: { AND: [meetingVisibility(viewer), { cancelledAt: null, meetingAt: { gte: new Date() } }] },
    orderBy: { meetingAt: "asc" },
    take: 5,
  });
  if (meetings.length === 0) return reply("ตอนนี้ไม่มีนัดประชุมที่กำลังจะถึงเลยจ้า กวิ้นๆ 💀", true);

  const lines = meetings.map((m, i) => `${i + 1}. ${m.title} — ${formatDateTime(m.meetingAt)}${m.location ? ` @ ${m.location}` : ""}`);
  return reply(["มาบอกนัดประชุมที่จะถึงจ้า กวิ้นๆ 🔥", ...lines].join("\n"), true);
}

// Pulls from the same source as the web /calendar page (task deadlines +
// meetings) instead of the separate ScheduleEvent model — เปลี่ยนจากดึง
// ScheduleEvent มาดึง list จากปฏิทิน (งาน + ประชุม) แทน.
async function handleScheduleCommand(interaction: Interaction) {
  const viewer = await linkedViewer(interaction);
  if (!viewer) return reply("เชื่อมบัญชีด้วย /link ก่อนดูปฏิทินครับ", true);
  const dateOpt = interaction.data?.options?.find((o) => o.name === "date")?.value;
  let rangeStart: Date;
  let rangeEnd: Date | undefined;
  if (dateOpt) {
    const day = new Date(String(dateOpt));
    if (isNaN(day.getTime())) return reply("อุ๊ยย รูปแบบวันที่ไม่ถูกต้องอ่ะ ใช้แบบ 2026-09-20 นะ กวิ้นๆ 💀", true);
    rangeStart = new Date(day.getFullYear(), day.getMonth(), day.getDate());
    rangeEnd = new Date(rangeStart.getTime() + 86_400_000);
  } else {
    rangeStart = new Date();
  }
  const deadlineWhere = rangeEnd ? { gte: rangeStart, lt: rangeEnd } : { gte: rangeStart };

  const [tasks, meetings] = await Promise.all([
    db.task.findMany({
      where: { AND: [taskVisibility(viewer), { deadline: deadlineWhere }] },
      include: { project: true },
      orderBy: { deadline: "asc" },
      take: dateOpt ? undefined : 10,
    }),
    db.meeting.findMany({
      where: { AND: [meetingVisibility(viewer), { cancelledAt: null, meetingAt: deadlineWhere }] },
      orderBy: { meetingAt: "asc" },
      take: dateOpt ? undefined : 10,
    }),
  ]);

  const items = [
    ...tasks
      .filter((t): t is typeof t & { deadline: Date } => t.deadline !== null)
      .map((t) => ({
        at: t.deadline,
        line: `[งาน] ${t.title}${t.project ? ` — ${t.project.name}` : ""} (กำหนดส่ง ${formatDateTime(t.deadline)})`,
      })),
    ...meetings.map((m) => ({
      at: m.meetingAt,
      line: `[ประชุม] ${m.title} — ${formatDateTime(m.meetingAt)}${m.location ? ` @ ${m.location}` : ""}`,
    })),
  ]
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, dateOpt ? undefined : 10);

  if (items.length === 0) return reply("ไม่มีอะไรในปฏิทินช่วงนี้เลยจ้า กวิ้นๆ 💀", true);

  const lines = items.map((it, i) => `${i + 1}. ${it.line}`);
  return reply(["นี่คือปฏิทินจ้า กวิ้นๆ 🔥", ...lines].join("\n"), true);
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-signature-ed25519");
  const timestamp = req.headers.get("x-signature-timestamp");

  if (!(await verifyDiscordRequest(rawBody, signature, timestamp))) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  let interaction: Interaction;
  try {
    interaction = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  // Discord sends this once when you first register the endpoint URL, and
  // will disable the endpoint if it's not answered correctly.
  if (interaction.type === InteractionType.PING) {
    return NextResponse.json({ type: InteractionResponseType.PONG });
  }

  if (interaction.type === InteractionType.APPLICATION_COMMAND_AUTOCOMPLETE) {
    if (interaction.data?.name === "tasks") return await handleTasksAutocomplete(interaction);
    return NextResponse.json({ type: InteractionResponseType.APPLICATION_COMMAND_AUTOCOMPLETE_RESULT, data: { choices: [] } });
  }

  if (interaction.type === InteractionType.APPLICATION_COMMAND) {
    const name = interaction.data?.name;
    try {
      if (name === "help") return handleHelp();
      if (name === "link") return await handleLinkCommand(interaction);
      if (name === "tasks") return await handleTasksCommand(interaction);
      if (name === "meetings") return await handleMeetingsCommand(interaction);
      if (name === "schedule") return await handleScheduleCommand(interaction);
    } catch (err) {
      console.error("[discord] command handling failed:", err);
      return reply("โอ๊ะ มีบางอย่างพังซะแล้วอ่ะ ลองใหม่อีกทีนะ กวิ้นๆ 💀", true);
    }
    return reply("ยังไม่รู้จักคำสั่งนี้เลยอ่ะ งงจัด กวิ้นๆ 🗿", true);
  }

  // Message components / modal submits — none wired up yet in this first pass.
  return NextResponse.json({ type: InteractionResponseType.PONG });
}
