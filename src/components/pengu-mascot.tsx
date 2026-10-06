"use client";

import Image from "next/image";
import { createContext, useContext, useState, type ReactNode } from "react";

const SceneContext = createContext({ toggle: () => {} });

export function WorkyLoginScene({ children }: { children: ReactNode }) {
  const [scene, setScene] = useState<"day" | "night" | "auto">("auto");
  return <SceneContext.Provider value={{ toggle: () => setScene(current => current === "auto" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "day" : "night") : current === "day" ? "night" : "day") }}><div className="worky-login-world" data-scene={scene}>{children}</div></SceneContext.Provider>;
}

export function WorkyCloudSwitch({ label }: { label: string }) {
  const { toggle } = useContext(SceneContext);
  return <button type="button" className="worky-cloud-switch" aria-label={label} title={label} onClick={toggle}><svg viewBox="0 0 40 32" fill="none" aria-hidden="true"><path d="M10 25H30C39 25 40 13 32 12C33 3 20 0 16 8C8 4 3 10 5 15C-2 18 2 25 10 25Z"/><path d="M12 15L16 11M19 9H23"/></svg></button>;
}

export function PenguScene({ children }: { children: ReactNode }) {
  return <div className="pengu-entry-art">{children}</div>;
}

export function PenguMascot({ pose, label }: { pose: "face" | "router" | "cloud"; label: string }) {
  const [reacting, setReacting] = useState(false);
  const asset = pose === "face" ? "avatar" : pose === "router" ? "network" : "cloud";
  return (
    <button
      type="button"
      aria-label={label}
      className={`pengu-play pengu-entry-${pose}${reacting ? " is-reacting" : ""}`}
      onClick={() => setReacting(true)}
      onPointerEnter={() => setReacting(true)}
      onPointerLeave={() => setReacting(false)}
      onFocus={() => setReacting(true)}
      onBlur={() => setReacting(false)}
    >
      <span className="pengu-reaction"><span className="pengu-idle"><Image src={`/brand/pengu-${asset}.png`} alt="" width={500} height={500} priority={pose === "face"} draggable={false} /></span></span>
    </button>
  );
}
