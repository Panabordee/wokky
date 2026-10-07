import Link from "next/link";
import Image from "next/image";
import { Icon } from "./icon";

// Shared empty-state treatment for list pages (projects, tasks, board,
// meetings) — replaces the old "single gray line of text" pattern with an
// icon + message + optional action, so an empty list still looks designed
// rather than looking broken.
export function EmptyState({
  icon,
  title,
  hint,
  actionHref,
  actionLabel,
}: {
  icon: string;
  title: string;
  hint?: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="pengu-empty-state flex flex-col items-center gap-2.5 rounded-2xl border border-app-border bg-app-surface/60 px-6 py-10 text-center">
      <div className="relative mb-1">
        <Image src={`/brand/pengu-v2/${({ folder_open: "portfolio", search: "nukkseup", groups: "jub", history: "dab", support_agent: "eh", calendar_month: "ann" } as Record<string, string>)[icon] ?? "exam/blue_pencil_withmouth"}.png`} alt="" width={144} height={144} className="h-36 w-36 object-contain" />
        <span className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-xl border border-app-border bg-app-surface text-app-accent"><Icon name={icon} size={18} /></span>
      </div>
      <p className="text-sm font-bold text-app-text">{title}</p>
      {hint && <p className="max-w-xs text-xs text-app-text-sub">{hint}</p>}
      {actionHref && actionLabel && (
        <Link
          href={actionHref}
          className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-app-accent px-4 py-2 text-xs font-bold text-app-accent-text"
        >
          <Icon name="add" size={15} />
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
