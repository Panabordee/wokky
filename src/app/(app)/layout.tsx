import { auth } from "@/auth";
import { avatarSrc } from "@/lib/avatar-src";
import { db } from "@/lib/db";
import { visibleNotifications } from "@/lib/visible-activity";
import { canManageUsers, ADMIN_ROLES } from "@/lib/permissions";
import { displayName } from "@/lib/display-name";
import { AppShell } from "@/components/app-shell";
import { RealtimeRefresh } from "@/components/realtime-refresh";

export default async function AppGroupLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session) return null; // proxy already guards every route in this group

  const sessionUser = await db.user.findUniqueOrThrow({
    where: { id: session.user.id },
    select: { id: true, avatarUrl: true },
  });

  const candidates = await db.notification.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
  });
  const visible = await visibleNotifications(session.user, candidates);
  const notifications = visible.slice(0, 10);
  const unread = visible.filter(notification => !notification.readAt).length;

  return (
    <AppShell
      userName={displayName({ name: session.user.name ?? "", nickname: session.user.nickname })}
      avatarSrc={avatarSrc(sessionUser.id, sessionUser.avatarUrl)}
      orgRole={session.user.orgRole}
      isRealAdmin={ADMIN_ROLES.includes(session.user.realOrgRole)}
      viewAsUser={session.user.viewAsUser}
      canManageUsers={canManageUsers({ orgRole: session.user.orgRole, departmentIds: [], projectIds: [] })}
      notifications={notifications.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        body: n.body,
        link: n.link,
        readAt: n.readAt,
        createdAt: n.createdAt.toISOString(),
      }))}
      unreadCount={unread}
    >
      <RealtimeRefresh />
      {children}
    </AppShell>
  );
}
