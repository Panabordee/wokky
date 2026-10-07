// A changed avatar must change the image URL too: React will otherwise keep
// the already loaded bytes even when the server component has fresh data.
export function avatarSrc(userId: string, avatarUrl: string | null | undefined): string {
  return avatarUrl
    ? `/api/avatars/${userId}?v=${encodeURIComponent(avatarUrl)}`
    : "/brand/pengu-avatar.png";
}
