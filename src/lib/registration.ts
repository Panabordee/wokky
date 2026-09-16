import { db } from "@/lib/db";

// Global on/off switch for staff self-registration (spec section 10).
// Auto-creates the singleton row on first read rather than requiring a
// separate seed step — defaults to open.
export async function isRegistrationOpen(): Promise<boolean> {
  const settings = await db.registrationSettings.upsert({
    where: { id: "singleton" },
    update: {},
    create: { id: "singleton", isOpen: true },
  });
  return settings.isOpen;
}

export async function setRegistrationOpen(isOpen: boolean): Promise<void> {
  await db.registrationSettings.upsert({
    where: { id: "singleton" },
    update: { isOpen, closedAt: isOpen ? null : new Date() },
    create: { id: "singleton", isOpen, closedAt: isOpen ? null : new Date() },
  });
}
