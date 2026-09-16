import { verifyKey } from "discord-interactions";

// Discord's equivalent of src/lib/line.ts — signature verification +
// outbound REST calls, kept in one place so the interactions route stays
// about dispatch, not transport.

const API_BASE = "https://discord.com/api/v10";

export async function verifyDiscordRequest(rawBody: string, signature: string | null, timestamp: string | null): Promise<boolean> {
  const publicKey = process.env.DISCORD_PUBLIC_KEY;
  if (!publicKey || !signature || !timestamp) return false;
  return verifyKey(rawBody, signature, timestamp, publicKey);
}

function botHeaders() {
  return {
    Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`,
    "Content-Type": "application/json",
  };
}

// Follow-up / plain channel message — the Discord equivalent of LINE's
// pushText. Used for anything sent outside the immediate interaction
// response window (e.g. the daily digest, task-created pings).
// `linkButton` adds a single "open in browser" button (Discord's LINK
// button style — style 5 — needs no interaction handling on our end,
// Discord just opens the URL client-side).
export async function sendChannelMessage(
  channelId: string,
  content: string,
  linkButton?: { label: string; url: string },
): Promise<void> {
  if (!process.env.DISCORD_BOT_TOKEN) return; // not configured — no-op, mirrors line.ts
  const components = linkButton
    ? [{ type: 1, components: [{ type: 2, style: 5, label: linkButton.label, url: linkButton.url }] }]
    : undefined;
  const res = await fetch(`${API_BASE}/channels/${channelId}/messages`, {
    method: "POST",
    headers: botHeaders(),
    body: JSON.stringify({ content, components }),
  });
  if (!res.ok) {
    console.error("[discord] sendChannelMessage failed:", res.status, await res.text().catch(() => ""));
  }
}

// Registers this app's slash commands. Guild-scoped (DISCORD_GUILD_ID) so
// changes show up instantly while iterating — global commands can take up
// to an hour to propagate. Called from scripts/register-discord-commands.mjs,
// not at request time.
export async function registerGuildCommands(commands: unknown[]): Promise<Response> {
  const appId = process.env.DISCORD_APPLICATION_ID;
  const guildId = process.env.DISCORD_GUILD_ID;
  if (!appId || !guildId) throw new Error("DISCORD_APPLICATION_ID/DISCORD_GUILD_ID not set");
  return fetch(`${API_BASE}/applications/${appId}/guilds/${guildId}/commands`, {
    method: "PUT",
    headers: botHeaders(),
    body: JSON.stringify(commands),
  });
}

// Discord interaction type/response-type numeric constants (kept local
// instead of pulling in discord-api-types just for these).
export const InteractionType = {
  PING: 1,
  APPLICATION_COMMAND: 2,
  MESSAGE_COMPONENT: 3,
  APPLICATION_COMMAND_AUTOCOMPLETE: 4,
  MODAL_SUBMIT: 5,
} as const;
export const InteractionResponseType = {
  PONG: 1,
  CHANNEL_MESSAGE_WITH_SOURCE: 4,
  DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE: 5,
  UPDATE_MESSAGE: 7,
  APPLICATION_COMMAND_AUTOCOMPLETE_RESULT: 8,
  MODAL: 9,
} as const;

// Ephemeral flag for a response only the invoking user can see — used for
// anything that isn't meant to clutter the shared channel (errors, "already
// used" style replies, matching LINE's private-reply-to-tapper equivalent
// where one exists, though LINE has no true ephemeral concept).
export const EPHEMERAL_FLAG = 1 << 6;
