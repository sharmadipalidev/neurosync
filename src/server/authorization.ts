import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/server/db";
import { adminAudit, user } from "@/server/db/schema";

export async function getIdentity(headers: Headers) {
  const session = await auth.api.getSession({ headers });
  if (!session?.user.id) return null;
  return await db.select({ id: user.id, role: user.role, email: user.email })
    .from(user).where(eq(user.id, session.user.id)).then(rows => rows[0] ?? null);
}

export async function auditAdminAccess(actorId: string, action: string, allowed: boolean) {
  await db.insert(adminAudit).values({ id: randomUUID(), actorId, action, allowed });
}
