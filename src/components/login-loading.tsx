"use client";

import { createPortal, useFormStatus } from "react-dom";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { PenguinSpinner } from "./penguin-spinner";

export function LoginLoading({ label }: { label: string }) {
  const { pending } = useFormStatus();
  const themeAnchor = useRef<HTMLSpanElement>(null);
  const [theme, setTheme] = useState<CSSProperties>({});
  useLayoutEffect(() => {
    if (!pending || !themeAnchor.current) return;
    const style = getComputedStyle(themeAnchor.current);
    setTheme({ "--pengu-panel": style.getPropertyValue("--pengu-panel"), "--worky-title": style.getPropertyValue("--worky-title") } as CSSProperties);
  }, [pending]);
  return <><span ref={themeAnchor} hidden />{pending && createPortal(<div role="status" aria-live="polite" aria-busy="true" className="worky-login-loading" style={theme}>
    <PenguinSpinner size={144} />
    <p>{label}</p>
  </div>, document.body)}</>;
}
