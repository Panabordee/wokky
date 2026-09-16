import Link from "next/link";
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
    <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-dashed border-app-border bg-app-surface/60 px-6 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-app-accent-soft text-app-accent">
        <Icon name={icon} size={24} />
      </span>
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
