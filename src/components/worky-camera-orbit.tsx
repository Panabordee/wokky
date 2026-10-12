import Image from "next/image";
import { Icon } from "./icon";
import type { CSSProperties } from "react";

// Keep the readable subject still; network nodes circle in actual CSS depth.
export function WorkyCameraOrbit({ className = "" }: { className?: string }) {
  return <div className={`worky-camera-orbit ${className}`} aria-hidden="true">
    <div className="worky-orbit-world">
      <Image src="/brand/worky-server.png" alt="" width={290} height={290} unoptimized className="worky-orbit-subject" />
      <div className="worky-orbit-stage">
        {(["cloud", "dns", "lan"] as const).map((icon, index) => <div key={icon} className="worky-orbit-slot" style={{ "--orbit-angle": `${index * 120}deg`, "--orbit-delay": `${index * -6}s` } as CSSProperties}>
          <div className="worky-orbit-counter"><span className="worky-orbit-face"><Icon name={icon} size={20} /></span></div>
        </div>)}
      </div>
    </div>
  </div>;
}
