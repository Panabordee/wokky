"use client";

import { usePathname } from "next/navigation";

// Re-mounts the page content on every route change (keyed by pathname)
// so the .page-enter fade/slide animation replays per navigation.
export function PageFade({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="page-enter min-w-0 flex-1">
      {children}
    </div>
  );
}
