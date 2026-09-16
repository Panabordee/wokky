// "Starting soon" meeting reminder — pings the lab app's Discord reminder
// endpoint. Read CRON_SECRET from .env.local so it stays out of the unit
// file. Mirrors camp-management-full/scripts/reminder.mjs.
import { readFileSync } from "node:fs";
const env = readFileSync("/home/snowball/camp-management-lab/.env.local", "utf8");
const secret = env.match(/^CRON_SECRET="?([^"\n]+)"?/m)?.[1];
if (!secret) {
  console.error("CRON_SECRET missing");
  process.exit(1);
}
const res = await fetch(
  `http://127.0.0.1:3334/api/discord/meeting-reminder?secret=${encodeURIComponent(secret)}`,
);
console.log("meeting-reminder:", res.status, await res.text());
