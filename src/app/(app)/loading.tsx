import Image from "next/image";
import { getT } from "@/lib/i18n";

export default async function Loading() {
  const { t } = await getT();
  return <div role="status" className="worky-loading-state">
    <Image src="/brand/pengu-v2/loading.png" alt="" width={100} height={100} />
    <span>{t("กำลังโหลด", "Loading")}</span>
    <span className="worky-loading-dots" aria-hidden="true"><i /><i /><i /></span>
  </div>;
}
