"use client";

import { useState } from "react";
import { FloatingDuckHelp, HelpModal } from "./help-button";

// Login page is a standalone server component (outside AppShell, no
// authenticated session yet), so it needs its own small bit of local
// state to host the same floating duck + modal shown everywhere else.
export function LoginHelp() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <FloatingDuckHelp onOpen={() => setOpen(true)} />
      <HelpModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
