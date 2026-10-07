import Image from "next/image";

export function PenguinSpinner({ size = 80 }: { size?: number }) {
  return <Image src="/brand/pengu-v2/loading.png" alt="" width={size} height={size} className="worky-penguin-spinner" unoptimized aria-hidden="true" />;
}
