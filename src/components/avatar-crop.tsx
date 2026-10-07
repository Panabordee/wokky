"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { saveAvatarDataUrl } from "@/app/(app)/profile/actions";
import { useT } from "./locale-context";

// ครอปรูปโปรไฟล์เป็นสี่เหลี่ยมจัตุรัส: เลือกไฟล์ → ลากจัดตำแหน่ง +
// สไลเดอร์ซูมในกรอบ 280×280 → ยืนยัน แล้ววาดลง canvas 256×256 → ส่ง
// data URL ให้ server action บันทึก (ตรวจ magic bytes ฝั่ง server อีกชั้น)
const FRAME = 320;
const OUT = 256;

export function AvatarCrop() {
  const router = useRouter();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ px: number; py: number; startX: number; startY: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImgSrc(String(reader.result));
      setScale(1);
      setPos({ x: 0, y: 0 });
      setOpen(true);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const onLoaded = (e: React.SyntheticEvent<HTMLImageElement>) => {
    setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight });
  };

  // displayed size = cover fit × user zoom; drag ถูก clamp ให้รูปคลุมกรอบเสมอ
  const cover = Math.max(FRAME / (natural.w || 1), FRAME / (natural.h || 1)) * scale;
  const dispW = natural.w * cover;
  const dispH = natural.h * cover;
  const clampAxis = (v: number, disp: number) =>
    disp <= FRAME ? (FRAME - disp) / 2 : Math.max(FRAME - disp, Math.min(0, v));
  const clampedX = clampAxis(pos.x, dispW);
  const clampedY = clampAxis(pos.y, dispH);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = { px: e.clientX, py: e.clientY, startX: clampedX, startY: clampedY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    setPos({
      x: dragRef.current.startX + (e.clientX - dragRef.current.px),
      y: dragRef.current.startY + (e.clientY - dragRef.current.py),
    });
  };
  const onPointerUp = () => (dragRef.current = null);

  const confirm = async () => {
    const img = document.querySelector<HTMLImageElement>("[data-crop-img]");
    if (!img || !imgSrc) return;
    setBusy(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = OUT;
      canvas.height = OUT;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no ctx");
      // source rect = ส่วนที่มองเห็นในกรอบ (แปลงกลับเป็นพิกเซลต้นฉบับ)
      const clampAxis = (v: number, disp: number) =>
        disp <= FRAME ? (FRAME - disp) / 2 : Math.max(FRAME - disp, Math.min(0, v));
      const srcX = -clampAxis(pos.x, dispW) / cover;
      const srcY = -clampAxis(pos.y, dispH) / cover;
      const srcSize = FRAME / cover;
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, OUT, OUT);
      ctx.drawImage(img, srcX, srcY, srcSize, srcSize, 0, 0, OUT, OUT);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
      await saveAvatarDataUrl(dataUrl);
      router.refresh();
      setOpen(false);
      setImgSrc(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <input
        type="file"
        accept=".jpg,.jpeg,.png,.webp"
        onChange={onFile}
        className="w-full rounded-lg border border-app-border bg-app-bg px-2 py-1.5 text-[11px] text-app-text file:mr-2 file:rounded-md file:border-0 file:bg-app-accent-soft file:px-2 file:py-1 file:text-[10px] file:font-bold file:text-app-accent"
      />

      {open && imgSrc && (
        <>
          <div
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 animate-[fade-in_0.15s_ease] bg-black/60"
          />
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
            <div className="w-full max-w-sm animate-[sheet-up_0.2s_ease] rounded-t-[22px] bg-app-surface p-5 [padding-bottom:calc(env(safe-area-inset-bottom,0px)+20px)] sm:animate-[fade-in_0.2s_ease] sm:rounded-[22px] sm:pb-5 sm:shadow-2xl">
              <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-app-border sm:hidden" />
              <p className="text-center text-[15px] font-extrabold text-app-text">{t("จัดตำแหน่งรูปโปรไฟล์", "Position your profile photo")}</p>

              {/* วงกลมแบบ LINE: รูปเลื่อนได้ในวง พื้นนอกวงหรี่ลง */}
              <div
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                className="relative mx-auto mt-3 touch-none"
                style={{ width: FRAME, height: FRAME }}
              >
                <div className="absolute inset-0 overflow-hidden rounded-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    data-crop-img
                    src={imgSrc}
                    alt="crop"
                    draggable={false}
                    onLoad={onLoaded}
                    className="absolute select-none"
                    style={{
                      width: dispW,
                      height: dispH,
                      transform: `translate(${clampedX}px, ${clampedY}px)`,
                    }}
                  />
                </div>
                {/* หรี่นอกวงกลม + ขอบบาง ๆ ให้เห็นขอบเขตชัด */}
                <div
                  className="pointer-events-none absolute inset-0 rounded-full"
                  style={{ boxShadow: "0 0 0 9999px rgba(0,0,0,0.55)", border: "2px solid rgba(255,255,255,0.35)" }}
                />
              </div>

              <div className="mt-3 flex items-center gap-2">
                <span className="text-[11px] font-bold text-app-text-sub">{t("ซูม", "Zoom")}</span>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.05}
                  value={scale}
                  onChange={(e) => setScale(Number(e.target.value))}
                  className="flex-1 accent-[var(--app-accent)]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setScale(1);
                    setPos({ x: 0, y: 0 });
                  }}
                  className="rounded-full bg-app-surface-2 px-3 py-1.5 text-[11px] font-bold text-app-text-sub"
                >
                  {t("จัดกึ่งกลาง", "Center")}
                </button>
              </div>
              <p className="mt-2 text-center text-[12px] font-bold text-app-text-sub">
                {t("👆 ลากตัวรูปเพื่อจัดตำแหน่ง · เลื่อนแถบซูม", "👆 Drag the photo to position it · use the slider to zoom")}
              </p>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="h-11 flex-1 rounded-full bg-app-surface-2 text-sm font-bold text-app-text"
                >
                  {t("ยกเลิก", "Cancel")}
                </button>
                <button
                  type="button"
                  onClick={confirm}
                  disabled={busy}
                  className="h-11 flex-1 rounded-full bg-app-accent text-sm font-bold text-app-accent-text"
                >
                  {busy ? t("กำลังบันทึก...", "Saving...") : t("ใช้รูปนี้", "Use this photo")}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
