"use client";

import { useEffect } from "react";

// Freezes the page behind an open modal/sheet/popup so it can't be
// scrolled or jump around while the overlay is up. Safe to call from
// multiple mounted modals at once — each restores its own prior value.
export function useBodyScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [active]);
}
