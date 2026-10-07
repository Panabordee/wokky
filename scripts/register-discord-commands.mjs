// Registers this app's slash commands with Discord. Guild-scoped (not
// global) so changes show up instantly in the test server instead of
// waiting up to an hour for global command propagation. Run this again
// any time a command is added/changed/removed — it's a full replace (PUT),
// not an incremental add.
//
// Usage: node scripts/register-discord-commands.mjs
import { readFileSync } from "node:fs";

const env = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
const get = (key) => env.match(new RegExp(`^${key}="?([^"\n]+)"?`, "m"))?.[1];

const appId = get("DISCORD_APPLICATION_ID");
// An explicit test guild leaves the production guild setting untouched.
const guildId = process.argv[2] || get("DISCORD_GUILD_ID");
const token = get("DISCORD_BOT_TOKEN");
if (!appId || !guildId || !token) {
  console.error("Missing DISCORD_APPLICATION_ID / DISCORD_GUILD_ID / DISCORD_BOT_TOKEN in .env.local");
  process.exit(1);
}
if (!/^\d{17,20}$/.test(guildId)) throw new Error("Invalid guild ID");

const commands = [
  { name: "help", description: "เปิดเมนูคำสั่งทั้งหมดจ้า กวิ้นๆ 🔥" },
  {
    name: "link",
    description: "เชื่อมบัญชี Discord กับบัญชีเว็บ (เอารหัสจากหน้า /profile)",
    options: [{ name: "code", description: "รหัสเชื่อมบัญชีจากหน้าเว็บ", type: 3, required: true }],
  },
  {
    name: "tasks",
    description: "งานค้าง — เลือก project หรือ department อย่างใดอย่างหนึ่ง",
    options: [
      {
        name: "project",
        description: "ดูงานค้างของโปรเจกต์นี้ (พิมพ์ค้นหาได้)",
        type: 3,
        required: false,
        autocomplete: true,
      },
      {
        name: "department",
        description: "ดูงานค้างของทุกโปรเจกต์ที่ฝ่ายนี้เกี่ยวข้อง (พิมพ์ค้นหาได้)",
        type: 3,
        required: false,
        autocomplete: true,
      },
    ],
  },
  { name: "meetings", description: "นัดประชุมที่กำลังจะถึง" },
  {
    name: "schedule",
    description: "ปฏิทินที่จะถึง (งาน+ประชุม)",
    options: [{ name: "date", description: "ดูวันที่เจาะจง เช่น 2026-09-20 (ไม่ใส่ = 10 รายการถัดไป)", type: 3, required: false }],
  },
];

const res = await fetch(`https://discord.com/api/v10/applications/${appId}/guilds/${guildId}/commands`, {
  method: "PUT",
  headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify(commands),
});

if (!res.ok) {
  console.error("Discord command registration failed", res.status);
  process.exit(1);
}
const registered = await res.json();
console.log("DISCORD_COMMANDS_REGISTERED", guildId, registered.map(command => command.name).join(","));
