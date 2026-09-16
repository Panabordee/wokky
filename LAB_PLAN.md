# แผนทำเวอร์ชัน "แล็บ" — LDAP auth + Discord bot

Branch นี้ (`lab`) คือ fork ของแอปสำหรับใช้ในแล็บแทนค่าย: สลับ **Google OAuth →
LDAP bind** และ **LINE bot → Discord bot** ส่วนแกนแอป (งาน/ฝ่าย/permission/
ปฏิทิน/i18n ฯลฯ) **ใช้ร่วมกับ `main` ได้เกือบทั้งหมด** เพราะ role/สิทธิ์อ่านจาก
`User.orgRole` ในฐานข้อมูล ไม่ผูกกับวิธี auth หรือแพลตฟอร์มบอท

**สถานะ ณ ตอนนี้:** ยังไม่มี LDAP server หรือ Discord application/bot token
จริงให้ทดสอบ — แผนนี้จึงแบ่งเป็นงานที่ **เขียน/scaffold ได้เลยตอนนี้** (ไม่ต้องมี
credential จริง) กับงานที่ **ต้องรอ credential ก่อนถึงจะต่อจบ** ไว้ชัดเจน

---

## สิ่งที่ต้องขอจากคุณก่อนต่อให้จบ (blocker)

### LDAP
- [ ] LDAP server URL (เช่น `ldaps://ldap.lab.example.ac.th:636`)
- [ ] Base DN สำหรับค้นหา user (เช่น `ou=users,dc=lab,dc=ac,dc=th`)
- [ ] Bind DN template หรือ service account สำหรับ search-then-bind
- [ ] Attribute ที่ใช้เป็น username/uid และ (ถ้ามี) attribute ที่บอก group/role
- [ ] Test account 1 ตัวสำหรับลองล็อกอินจริง

### Discord
- [ ] สร้าง Discord Application ที่ https://discord.com/developers/applications
- [ ] Bot Token, Application ID, Public Key (สำหรับตรวจลายเซ็น interaction)
- [ ] เชิญบอทเข้า server ทดสอบ (ต้องมีสิทธิ์ `applications.commands` +
      `bot` scope)
- [ ] Server (guild) ID ของแล็บที่จะใช้ทดสอบ

---

## Phase 1 — Auth: Google OAuth → LDAP (แทนที่ `src/auth.ts`)

สถาปัตยกรรมปัจจุบัน: NextAuth v5 + `Google` provider, callback `signIn`
เช็ค `ALLOWED_EMAIL_REGEX`, callback `jwt`/`session` ผูก `orgRole`,
`departmentIds` เข้า session

แผน:
- [ ] เปลี่ยนเป็น NextAuth `Credentials` provider — รับ username/password จาก
      ฟอร์ม login แทนปุ่ม Google, ทำ **search-then-bind** ผ่าน `ldapjs`
      (search ด้วย service account หา DN ของ user จาก username → bind ด้วย DN
      + password ที่กรอก → bind สำเร็จ = auth ผ่าน)
- [ ] เขียนหน้า `/login` ใหม่เป็นฟอร์ม username/password (ทิ้งปุ่ม "เข้าสู่ระบบ
      ด้วย Google" ของ branch นี้ไปเลย — ปุ่มเดิมยังอยู่ใน `main`)
- [ ] Identity key: จาก "email" (Google) → "LDAP uid/username" — ต้องตรวจทุก
      จุดในโค้ดที่ assume `user.email` เป็น unique identifier (เช่น การ
      "เพิ่มผู้ใช้ด้วยอีเมล" ในหน้าแอดมิน, `PRESIDENT_EMAIL` lock) ว่าควร
      เปลี่ยนเป็น username หรือยังคง email เป็น field แสดงผลแยกจาก identity
- [ ] Role mapping: ตัดสินใจว่าจะ map LDAP group → `orgRole` อัตโนมัติ หรือ
      ยังให้แอดมิน assign role เองในหน้า `/admin` เหมือนเดิม (แนะนำ: เริ่มจาก
      manual ก่อน เพราะ auto-map ต้องรู้โครงสร้าง group ของแล็บจริงก่อน)
- [ ] Env vars ใหม่: `LDAP_URL`, `LDAP_BASE_DN`, `LDAP_BIND_DN`,
      `LDAP_BIND_PASSWORD`, `LDAP_USERNAME_ATTR` (แทนที่
      `AUTH_GOOGLE_ID/SECRET`, `ALLOWED_EMAIL_REGEX`)

**ทำได้เลยตอนนี้** (ไม่ต้องมี LDAP จริง): เขียน provider code +
`.env.example` ใหม่ + หน้า login ฟอร์ม — typecheck/build ผ่านได้โดยยังไม่ผูก
กับ server จริง แต่ **เทส bind จริงไม่ได้จนกว่าจะมี credential**

## Phase 2 — Bot: LINE → Discord

สถาปัตยกรรมปัจจุบัน: `src/app/api/line/webhook/route.ts` — รับ HTTP POST
webhook, verify HMAC-SHA256 signature, dispatch ตาม command/postback ด้วย
`if/else if` chain ยาว, state machine ใน `Map` (`pendingActions`,
`activeUpdateBatch`) เก็บ per-group ใน memory, ผูกฝ่าย↔กลุ่มผ่าน
`DepartmentLineGroup`

แผน:
- [ ] Discord รับ interaction ผ่าน **HTTP webhook เดียวกันแบบ LINE ได้**
      (Discord's "Interactions Endpoint URL") — ไม่ต้องใช้ gateway/WebSocket
      แบบ bot ทั่วไป เข้ากับ Next.js API route pattern เดิมได้พอดี
- [ ] Verify request ด้วย Ed25519 signature (ใช้ Public Key) แทน
      HMAC-SHA256 — ใช้ lib `discord-interactions` (ฟังก์ชัน
      `verifyKey`)
- [ ] Slash command ต้อง **register ล่วงหน้า** ผ่าน Discord REST API (สคริปต์
      แยก รันตอน deploy) — ต่างจาก LINE ที่ parse ข้อความอิสระ ตาราง map
      คำสั่งเดิม → Discord slash command:

  | LINE (ข้อความ) | Discord (slash command) |
  |---|---|
  | `/bind รหัส` | `/bind code:<รหัส>` |
  | `/unbind` | `/unbind` |
  | `/งาน` | `/tasks` |
  | `/ประชุม` | `/meetings` |
  | `/กำหนดการ` | `/schedule` |
  | `/update` (เลือกงานแล้วเปลี่ยนสถานะ) | `/update` → Discord select menu แทน carousel การ์ด |
  | `/issue` | `/issue` |
  | `/add` (+ ประเภท + ข้อความอิสระ + วันที่) | `/add type:<งาน/ประชุม/กำหนดการ>` → **Modal** เก็บชื่อ + คำอธิบาย ในทีเดียว (Discord modal ดีกว่า flow ข้อความหลายรอบของ LINE) |
  | `/help` | `/help` |

- [ ] UI แทนที่: Flex Message → **Embed**, postback button → **Button/Select
      Menu component**, `datetimepicker` postback → Discord ไม่มี native date
      picker ใน interaction — ใช้ **Modal + text input** (`YYYY-MM-DD HH:mm`)
      หรือ select menu ปี/เดือน/วันแบบ custom เหมือน `DateTimeField` แต่ทำเป็น
      หลาย interaction step
- [ ] State machine: `pendingActions`/`activeUpdateBatch` Map ยังใช้แนวคิด
      เดิมได้ (keyed ด้วย Discord channel/user id แทน LINE groupId) — แต่หลาย
      ที่ที่ LINE ต้องใช้ free-text หลายรอบ (เพราะไม่มี modal ตอนออกแบบ) ควร
      **รวบเป็น modal เดียว** แทน ลดจำนวน state ที่ต้องจำ
- [ ] DB: เพิ่ม `DepartmentDiscordChannel` (คู่ขนานกับ `DepartmentLineGroup`
      เดิม ไม่แก้ตารางเดิม เพื่อให้ schema ใช้ร่วมกับ `main` ได้ถ้า merge กลับ
      ในอนาคต) — `departmentId`, `discordChannelId`, `discordGuildId`,
      `boundAt`
- [ ] แยก business logic ที่ใช้ร่วมกันได้จริง (สร้าง task/comment, เปลี่ยน
      สถานะ, ผูกฝ่าย) ออกจาก handler เป็น shared service function — ทั้ง
      LINE (ใน `main`) และ Discord (ใน `lab`) เรียกใช้ฟังก์ชันเดียวกันได้ถ้า
      วางไว้ใน `src/lib/` (ไม่ใช่ inline ใน route handler)

**ทำได้เลยตอนนี้** (ไม่ต้องมี bot token จริง): เขียน route handler +
signature verification + command dispatch skeleton + DB migration — เทส
จริงกับ Discord server ได้ก็ต่อเมื่อมี bot token/public key แล้ว

## Phase 3 — Deploy

- [ ] แล็บรันคนละ instance กับ production ค่าย (คนละ DB, คนละโดเมน/พอร์ต,
      คนละ systemd service) — ใช้ `INSTALL.md`/`DEPLOY.md` เดิมเป็นฐาน แค่
      เปลี่ยนไฟล์ `.env.local` ให้ชี้ LDAP/Discord แทน Google/LINE
- [ ] Slash command ต้อง register ใหม่ทุกครั้งที่เพิ่ม/แก้คำสั่ง (สคริปต์
      `scripts/register-discord-commands.mjs` แยกจาก build ปกติ)

---

## ลำดับแนะนำ

1. เขียนโครง Phase 1 + Phase 2 (โค้ด scaffold, DB migration, .env.example) —
   ทำได้เลยตอนนี้โดยไม่ต้องรอ credential
2. รอ LDAP + Discord credential จากคุณ
3. ต่อสายจริง ทดสอบ login จริง + คำสั่งบอทจริงทีละคำสั่ง
4. Deploy แยก instance สำหรับแล็บ

## หมายเหตุ

- `main` (production ค่าย) **ไม่แตะเลย** — ยังใช้ Google OAuth + LINE bot
  เหมือนเดิม 100%
- ถ้าในอนาคตอยากให้ `main` รองรับทั้งสองแบบพร้อมกัน (เลือก auth
  provider/บอทได้ต่อ deployment ผ่าน env) ค่อย merge `lab` กลับเข้า `main`
  แบบ opt-in ทีหลังได้ — แต่ยังไม่ทำตอนนี้ตามที่คุยกัน

---

## Backlog — ทำทีละอย่าง (สั่งไว้ 2026-09-16)

**ทำครบทั้ง 8 ข้อแล้ว** (2026-09-16) สรุปว่าอยู่ตรงไหน:

1. ✅ **เอา LINE ออกทั้งหมด** — ลบ `src/app/api/line/`, `src/lib/line.ts`,
   `src/lib/master-group.ts`, `scripts/reminder.mjs`, และ model
   `DepartmentLineGroup`/`MasterLineGroup`/`LineChatLog` ออกจาก schema แล้ว
2. ✅ **Command เห็นเฉพาะของ user คนนั้น** — `/link code:XXXXXX` ผูก Discord
   ↔ user ผ่าน `DiscordLinkCode` (สร้างที่ `/profile`) → `DiscordLink`,
   `/tasks` กรองเฉพาะโปรเจกต์ของคนที่เชื่อมไว้แล้วตอบแบบ ephemeral
3. ✅ **โปรเจกต์ + role-based** — `Project`/`ProjectMember`
   (LEAD/MEMBER)/`ProjectJoinRequest`, งาน (`Task.projectId`) ผูกกับโปรเจกต์
   แทนฝ่าย — `/projects`, `/projects/new`, `/projects/[id]`
4. ✅ **Activity log ให้ทุกคนดูได้** — `/activity` กรองเหลือแค่
   `IMPORTANT_ACTIONS` (`src/lib/activity-labels.ts`) แยกจากแท็บ admin
   "ประวัติ" ที่ยังเห็นทุกอย่างแบบเดิม
5. ✅ **บอท Discord เหลือแค่ประกาศ + ดูงานค้าง** — ไม่มีการสร้างงาน/นัดประชุม
   ผ่านบอทเลย, เพิ่ม push ประกาศเว็บ → Discord ผ่าน
   `DISCORD_ANNOUNCEMENT_CHANNEL_ID` (ไม่ตั้งค่า = ข้ามเงียบๆ)
6. ✅ **ระบบขอเปิดโปรเจกต์** — สร้างโปรเจกต์ระบุ `desiredHeadcount` +
   `ProjectRequiredDepartment`, ดูสมาชิกปัจจุบันได้ที่ `/projects/[id]`
7. ✅ **คำขอข้ามฝ่าย + แจ้งปัญหา** — model `HelpRequest`
   (kind REQUEST/ISSUE) ที่ `/requests`, `/requests/new`, `/requests/[id]`
8. ✅ **UI สีฟ้า + desktop-first** — ทำโดยอีกคน (ตาม prompt ที่ส่งไป) +
   เก็บงานเพิ่มเติมเอง (elevation scale, type scale, EmptyState component,
   admin dashboard เป็นตาราง — ดู commit "Visual polish pass")

ยังไม่ได้ทำ (ไม่ได้อยู่ในลิสต์เดิม แต่เจอระหว่างทาง): เอา day-of check-in
(เช็คชื่อวันงาน) ออกแล้วตามที่สั่งเพิ่มทีหลัง, เปลี่ยนชื่อแอปเป็น "wokky",
เปลี่ยนคำว่า "ประธาน/รองประธาน" เป็น "admin" ทั่วทั้งเว็บ
