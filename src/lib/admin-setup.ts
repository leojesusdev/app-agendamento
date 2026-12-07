import bcrypt from "bcryptjs";
import { prisma } from "./prisma";

export async function checkNeedsAdminSetup(): Promise<{
  needsSetup: boolean;
  defaultAdminId: string | null;
}> {
  const admins = await prisma.adminUser.findMany({
    select: { id: true, email: true, passwordHash: true },
    take: 2,
  });

  if (admins.length === 0) {
    return { needsSetup: true, defaultAdminId: null };
  }

  // Also treat the legacy seeded default account (admin@navalhaebrasa.com.br / admin123) as needing first-time setup
  if (
    admins.length === 1 &&
    admins[0].email === "admin@navalhaebrasa.com.br"
  ) {
    const isStillDefault = await bcrypt.compare("admin123", admins[0].passwordHash);
    if (isStillDefault) {
      return { needsSetup: true, defaultAdminId: admins[0].id };
    }
  }

  return { needsSetup: false, defaultAdminId: null };
}
