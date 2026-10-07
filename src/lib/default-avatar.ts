import { randomInt } from "node:crypto";
import { AVATAR_PRESETS, V2_AVATARS } from "./avatar-presets";

export function randomDefaultAvatar(): string {
  return `preset:${V2_AVATARS[randomInt(V2_AVATARS.length)].id}`;
}

export function isSavedAvatar(value: string | null | undefined): boolean {
  return !!value && (value.startsWith("avatars/") || AVATAR_PRESETS.some(preset => value === `preset:${preset.id}`));
}
