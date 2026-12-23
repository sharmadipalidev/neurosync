import { symmetricEncrypt } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { env } from "@/env";
import { conn, db } from "@/server/db";
import { account } from "@/server/db/schema";

async function protect(token: string | null) {
  if (!token || token.startsWith("$ba$") || (token.length % 2 === 0 && /^[0-9a-f]+$/i.test(token))) return token;
  return symmetricEncrypt({ key: env.BETTER_AUTH_SECRET, data: token });
}

async function main() {
  let updated = 0;
  await db.transaction(async tx => {
    const records = await tx.select({
      id: account.id, accessToken: account.accessToken, refreshToken: account.refreshToken, idToken: account.idToken,
    }).from(account).for("update");
    for (const record of records) {
      const accessToken = await protect(record.accessToken);
      const refreshToken = await protect(record.refreshToken);
      const idToken = await protect(record.idToken);
      if (accessToken === record.accessToken && refreshToken === record.refreshToken && idToken === record.idToken) continue;
      await tx.update(account).set({ accessToken, refreshToken, idToken }).where(eq(account.id, record.id));
      updated++;
    }
  });
  console.log(`Protected legacy authentication credentials in ${updated} account record(s).`);
}

main().catch(() => {
  console.error("Unable to protect legacy authentication credentials.");
  process.exitCode = 1;
}).finally(() => conn.end());
