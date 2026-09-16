# wokky — Lab Project Management (lab variant of checkped)

ระบบจัดการโปรเจกต์/งาน/ประชุม/กำหนดการ/ไฟล์สำหรับแล็บ เขียนด้วย Next.js 16
(App Router + Server Actions) + Prisma + PostgreSQL + Tailwind v4 นี่คือ
**เวอร์ชันแล็บ** (branch `lab`) — fork จาก checkped (ค่าย, branch `main`) โดย
สลับ auth เป็น **authentik (OIDC)**, บอทเป็น **Discord** (ไม่มี LINE), และ
โครงสร้างงานเป็นแบบ **โปรเจกต์** แทนฝ่าย ดูแผน/เหตุผลเต็มๆ ที่
[`LAB_PLAN.md`](./LAB_PLAN.md)

---

## เริ่มใช้งาน

```bash
npm install
npx prisma migrate deploy   # หรือ migrate dev ระหว่างพัฒนา
npm run prisma:seed         # สร้างฝ่ายเริ่มต้น (TechOps, Facility, Finance, Academic, Public Relations, Catering)
npm run build
npm run start:lab           # พอร์ต 3334, TZ=Asia/Bangkok
```

### Environment (.env.local)

| ตัวแปร | ความหมาย |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `AUTHENTIK_ISSUER` / `AUTHENTIK_CLIENT_ID` / `AUTHENTIK_CLIENT_SECRET` | authentik OIDC provider (แทน Google) |
| `AUTH_SECRET` | กุญแจเข้ารหัส session JWT |
| `AUTH_URL` | โดเมนสาธารณะของ instance นี้ (จำเป็นเมื่ออยู่หลัง reverse proxy) |
| `ALLOWED_EMAIL_REGEX` | เปิดกว้าง (`.*`) เพราะ authentik เป็นด่านคัดกรองอยู่แล้ว |
| `PRESIDENT_EMAIL` | ล็อก admin ถาวร (comma-separated) — self-heal ทุก session refresh |
| `DISCORD_APPLICATION_ID` / `DISCORD_PUBLIC_KEY` / `DISCORD_BOT_TOKEN` / `DISCORD_GUILD_ID` | Discord bot (ไม่บังคับ — ไม่ใส่ = คำสั่งบอทใช้ไม่ได้) |

ชั้นปี/ฝ่ายของ user ใหม่มาจาก **roster** ใน `src/lib/lab-roster.ts` (แม็บด้วยชื่อ
เต็มภาษาอังกฤษที่ authentik ส่งมาใน claim `name`) ไม่ใช่การเดาจากอีเมลหรือ
ลงทะเบียนเองแล้ว — คนที่ไม่อยู่ใน roster จะยังไม่ได้ฝ่าย แต่เข้าเว็บได้ปกติ
(เห็นงานทั้งหมดแบบอ่านอย่างเดียว) ให้ admin ไปเพิ่มฝ่ายให้ทีหลังในหน้า `/admin`

---

## โครงสร้างหน้าจอ

| เส้นทาง | คำอธิบาย |
|---|---|
| `/` | หน้าแรก: ประกาศล่าสุด, สถิติงาน, กำหนดการที่จะถึง, งานใกล้ครบกำหนด |
| `/projects` | **โปรเจกต์** — การ์ดแต่ละโปรเจกต์ (หัวหน้า, จำนวนคน/เป้าหมาย, ฝ่ายที่ต้องการ, จำนวนงาน) กด `+` เพื่อเสนอโปรเจกต์ใหม่ |
| `/projects/[id]` | รายละเอียดโปรเจกต์: สมาชิก + role, คำขอเข้าร่วม (อนุมัติ/ปฏิเสธ — หัวหน้า/admin เท่านั้น), งานในโปรเจกต์, เปลี่ยนสถานะโปรเจกต์ |
| `/tasks` | งาน: "งานทั้งหมด (org-wide)" / "งานในโปรเจกต์ของฉัน" / "งานสาธารณะ (โปรเจกต์อื่น)" + ค้นหา + filter ตามโปรเจกต์ |
| `/tasks/[id]` | หน้างาน: สถานะ, กำหนดส่ง, ลบ (หัวหน้าโปรเจกต์/admin), เปิดสาธารณะ, คอมเมนต์ + แจ้งปัญหา + ไฟล์แนบ |
| `/calendar` | ปฏิทิน: จุดส้ม = งาน, จุดเขียว = ประชุม |
| `/schedule` | กำหนดการวันงาน: นาฬิกาสด + countdown, แก้ไข/ลบได้ (admin) |
| `/meetings` | ประชุม: นัดประชุม (ทุกฝ่าย / หัวหน้า+รอง / หลายฝ่าย), อัปโหลดจดประชุม |
| `/board` | ไฟล์กลาง + ไฟล์ฝ่าย (`/board/[deptId]`) — ยังผูกกับ**ฝ่าย** เหมือนเดิม (ไม่ใช่โปรเจกต์) |
| `/profile`, `/onboarding` | ข้อมูลตัวเอง / เลือกชั้นปี (เฉพาะคนที่ roster เดาไม่ได้) |
| `/admin` | เฉพาะ admin: แดชบอร์ด (**ความคืบหน้ารายโปรเจกต์** + Export xlsx), ฝ่ายงาน, ผู้ใช้งาน, ประกาศ, ประวัติ |

`/register`, `/registration-closed` ยังอยู่ในโค้ดแต่**เข้าไม่ถึงแล้ว** (ไม่มี
self-service registration ในแล็บ — department มาจาก roster หรือ admin เท่านั้น)

---

## โปรเจกต์ vs ฝ่าย

- **ฝ่าย (Department)** = กลุ่มทักษะ/สังกัดของคน (TechOps, Facility, Finance,
  Academic, Public Relations, Catering) — ยังใช้กับ **ไฟล์ (board)** และ
  **ประชุม** เหมือนเดิม
- **โปรเจกต์ (Project)** = หน่วยงานจริง ที่**งาน (Task)** ผูกอยู่ — มีหัวหน้า
  (`ProjectMember.role = LEAD`), ระบุฝ่ายที่ต้องการ
  (`ProjectRequiredDepartment`), จำนวนคนเป้าหมาย, และรับสมัครสมาชิกผ่าน
  `ProjectJoinRequest`
- ใครก็เสนอโปรเจกต์ใหม่ได้ (กลายเป็นหัวหน้าโปรเจกต์นั้นทันที) — ไม่ต้องขอ
  admin ก่อน

---

## สิทธิ์ (Permission matrix) — `src/lib/permissions.ts` + `src/lib/project-permissions.ts`

| การกระทำ | admin (PRESIDENT/VICE_PRESIDENT) | สมาชิกโปรเจกต์ (LEAD) | สมาชิกโปรเจกต์ (MEMBER) | ไม่ได้อยู่โปรเจกต์ไหนเลย |
|---|---|---|---|---|
| ดูงานทุกโปรเจกต์ | ✓ | เฉพาะโปรเจกต์ตัวเอง | เฉพาะโปรเจกต์ตัวเอง | ✓ (read-only) |
| สร้าง/แก้/เปลี่ยนสถานะงาน | ✓ | ✓ (โปรเจกต์ตัวเอง) | ✓ (โปรเจกต์ตัวเอง) | — |
| **ลบงาน** | ✓ | ✓ (โปรเจกต์ตัวเอง) | — | — |
| เสนอโปรเจกต์ใหม่ | ✓ | ✓ | ✓ | ✓ |
| อนุมัติ/ปฏิเสธคำขอเข้าร่วมโปรเจกต์ | ✓ | ✓ (โปรเจกต์ตัวเอง) | — | — |
| ลบสมาชิกออกจากโปรเจกต์ | ✓ | ✓ (โปรเจกต์ตัวเอง) | — | — |
| แสดงความเห็น/แจ้งปัญหา | ทุกงานที่มองเห็น | ✓ | ✓ | ✓ (งานที่มองเห็น) |
| จัดการผู้ใช้ / เปลี่ยน role / ฝ่าย | ✓ | — | — | — |
| ประกาศ / กำหนดการ / นัดประชุม (org-wide) | ✓ | — | — | — |

- **งาน org-wide** (`projectId = null`) ทุกคนเห็น แก้ได้เฉพาะ admin
- **งานสาธารณะ** (`isPublic`) = โปรเจกต์เจ้าของเปิดให้ทุกคนดูได้ (แก้ไม่ได้ถ้าไม่ใช่สมาชิก)
- PRESIDENT กับ VICE_PRESIDENT แสดงผลเป็น **"admin"** เหมือนกันทุกจุดในหน้าเว็บ (สิทธิ์เดิมเหมือนกันอยู่แล้ว)

---

## Discord bot

ดูรายละเอียดตั้งค่า/คำสั่งทั้งหมดที่ [`LAB_PLAN.md`](./LAB_PLAN.md) สรุปคำสั่ง
ปัจจุบัน (org-wide ทั้งหมด ไม่มีการผูกช่องกับฝ่าย/โปรเจกต์):

| คำสั่ง | คำอธิบาย |
|---|---|
| `/help` | เปิดเมนูคำสั่ง |
| `/tasks` | งานค้างทั้งหมด (ทุกโปรเจกต์) |
| `/meetings` | นัดประชุมที่กำลังจะถึง |
| `/schedule [date]` | กำหนดการค่าย (ใส่วันที่เพื่อดูเจาะจง) |

Endpoint: `/api/discord/interactions` (Ed25519 signature verification, ไม่ผ่าน
session cookie — ยกเว้นใน `src/proxy.ts`) ลงทะเบียนคำสั่งด้วย
`node scripts/register-discord-commands.mjs`

**ยังไม่มี**: การสร้างงาน/นัดประชุมผ่านบอท (ตัดออกแล้วตามที่สั่ง), การผูก
ตัวตน Discord ↔ user ในเว็บ (จำเป็นถ้าจะทำคำสั่งที่กรองเฉพาะของ user นั้นๆ —
มี schema `DiscordLink`/`DiscordLinkCode` เตรียมไว้แล้วแต่ยังไม่มี flow จริง)

---

## ระบบสำคัญ

### Realtime (SSE)
`/api/events` — ทุกแท็บต่อ SSE 1 เส้น Server Action ที่แก้ข้อมูลจะ publish ผ่าน `src/lib/events.ts` (registry อยู่บน `globalThis` เพราะ Turbopack แยก module instance ระหว่าง action/route runtime) แล้วทุกหน้าจอ `router.refresh()` ภายใน ~300ms

### ตัวเลือกเวลา
`DateTimeField` — วัน / เดือน / ปี / 24 ชม. แบบ segmented select รองรับทั้งไทย/อังกฤษ (i18n), ช่องไม่บังคับมี toggle switch ส่งค่าเดิม `YYYY-MM-DDTHH:mm` (server = Asia/Bangkok)

### Anti-spam
`src/lib/rate-limit.ts` (sliding window, per-user): คอมเมนต์ 5 ครั้ง/นาที, สร้างงาน 10/นาที + ห้ามข้อความซ้ำภายใน 10 นาที

### ไฟล์อัปโหลด
เฉพาะ **PDF / Excel (.xls .xlsx) / Word (.doc .docx)** ≤ 10MB ทุกจุด — ตรวจฝั่ง server ใน `src/lib/uploads.ts`, เก็บที่ `/uploads` นอก public, ดาวน์โหลดผ่าน route ที่ตรวจสิทธิ์เสมอ

### Activity log
ทุก action สำคัญบันทึก `ActivityLog` แบบ fail-safe — ตอนนี้ดูได้เฉพาะในแท็บ admin "ประวัติ" (ยังไม่ได้เปิดให้ทุกคนดู — อยู่ใน backlog ดู `LAB_PLAN.md`)

---

## Data model (Prisma) สรุป

`User` (role/yearLevel/studentId), `UserDepartment` (isPrimary), `Department`
(capacity — ไม่มี LINE bind code แล้ว), **`Project`** (+status/desiredHeadcount),
**`ProjectMember`** (role LEAD/MEMBER), **`ProjectRequiredDepartment`**,
**`ProjectJoinRequest`**, `Task` (+**projectId** แทน department links,
+isPublic), `TaskComment` (+fileUrl), `BoardItem` (departmentId nullable =
ไฟล์กลาง), `ScheduleEvent`, `Meeting` + `MeetingDepartment` + `MeetingMinute`,
`Announcement`, `ActivityLog`, `Notification`, `RegistrationSettings`
(ไม่ใช้งานแล้วแต่ยังไม่ลบ), `DiscordLink` / `DiscordLinkCode` (เตรียมไว้ ยัง
ไม่ใช้จริง), `HelpRequest` (เตรียม schema ไว้สำหรับระบบขอความช่วยเหลือ
ข้ามฝ่าย/แจ้งปัญหา — ยังไม่มี UI)

---

## หมายเหตุเทคนิค

- Next.js 16: middleware ชื่อ `proxy.ts` (Node runtime) — auth gate อยู่ที่นี่, ยกเว้น `/api/discord/interactions` ที่ตรวจ signature เองแทน session
- Reverse proxy: ตั้ง `AUTH_URL` ให้ตรงโดเมน มิฉะนั้น redirect ผิด origin; SSE ต้องไม่ถูก buffer
- รันคู่ขนานกับ production (checkped, branch `main`, พอร์ต 3333) ได้ — คนละ checkout (`camp-management-lab`), คนละ DB (`camp_management_lab`), คนละ systemd service (`checkped-lab`), พอร์ต 3334
- ดู [`INSTALL.md`](./INSTALL.md) สำหรับขั้นตอนติดตั้งแบบย่อ, [`LAB_PLAN.md`](./LAB_PLAN.md) สำหรับแผน/backlog ที่เหลือ
