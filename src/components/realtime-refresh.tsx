"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Realtime refresh: one SSE connection per browser tab. Any Server Action
// anywhere in the app (another user's device included) emits an event, and
// the relevant screen re-fetches its server components immediately — task
// status changes, new comments, board uploads, admin role edits, all show
// up without anyone pressing reload.
//
// Debounced: router.refresh() re-runs the whole route tree, so a burst of
// events collapses into a single re-render.
export function RealtimeRefresh() {
  const router = useRouter();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let pending = false;

    const scheduleRefresh = () => {
      pending = true;
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        if (pending) {
          pending = false;
          router.refresh();
        }
      }, 300);
    };

    const source = new EventSource("/api/events");
    source.addEventListener("refresh", scheduleRefresh);
    // Drop and reconnect cleanly when the tab is hidden — saves server
    // resources; EventSource auto-reconnects when visible again via the
    // browser (we re-open manually for reliability).
    const onVisibility = () => {
      if (document.visibilityState === "visible" && source.readyState === EventSource.CLOSED) {
        window.location.reload();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      source.close();
      document.removeEventListener("visibilitychange", onVisibility);
      if (timer) clearTimeout(timer);
    };
  }, [router]);

  return null;
}
