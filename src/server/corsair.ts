import "dotenv/config";
import { createCorsair, setupCorsair } from "corsair";
import { gmail } from "@corsair-dev/gmail";
import { googlecalendar } from "@corsair-dev/googlecalendar";
import { conn } from "./db/index";
import { env } from "@/env";



export const corsair = createCorsair({
  plugins: [gmail(), googlecalendar()],
  database: conn,
  kek: env.CORSAIR_KEK,
  multiTenancy: true,
});

const provisioned = new Set<string>();
const provisioning = new Map<string, Promise<void>>();

export async function ensureCorsairTenant(userId: string, force = false) {
  const pending = provisioning.get(userId);
  if (pending) return pending;
  if (!force && provisioned.has(userId)) return;
  const setup = (async () => {
    try {
      await setupCorsair(corsair, { tenantId: userId });
    } catch (error) {
      if ((error as { code?: string }).code !== "23505") throw error;
      // A concurrent process may have inserted the same unique integration or account.
      await setupCorsair(corsair, { tenantId: userId });
    }
    provisioned.add(userId);
  })();
  provisioning.set(userId, setup);
  try { await setup; } finally { provisioning.delete(userId); }
}

// OAuth client credentials are application configuration; callers never supply them.
export async function prepareGoogleConnection(userId: string) {
  await ensureCorsairTenant(userId, true);
  for (const keys of [corsair.keys.gmail, corsair.keys.googlecalendar]) {
    if (await keys.get_client_id() !== env.GOOGLE_CLIENT_ID) await keys.set_client_id(env.GOOGLE_CLIENT_ID);
    if (await keys.get_client_secret() !== env.GOOGLE_CLIENT_SECRET) await keys.set_client_secret(env.GOOGLE_CLIENT_SECRET);
  }
}
