import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/server/db";
import { env } from "@/env";
import * as schema from "@/server/db/schema";
import { ensureCorsairTenant } from "@/server/corsair";

// NOTE: syncGoogleTokens was removed. Better Auth sign-in now only requests
// profile + email scopes. Gmail/Calendar tokens are managed entirely by
// Corsair's own OAuth flow via /api/connect?plugin=gmail|googlecalendar.



export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  trustedOrigins: ["http://localhost:3000", "http://localhost:3001"],
  trustHost: true,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),

  account: { encryptOAuthTokens: true },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          try {
            await ensureCorsairTenant(user.id);
            console.log("[Auth Hook] Corsair tenant created for user:", user.id);
          } catch (err) {
            console.error("[Auth Hook] Failed to provision Corsair tenant");
          }
        },
      },
    },
    session: {
      create: {
        after: async (session) => {
          try {
            await ensureCorsairTenant(session.userId);
          } catch (err) {
            console.error("[Auth Hook] Failed to provision Corsair tenant on sign-in");
          }
        },
      },
    },
    account: {
      create: {
        before: async (account) => ({ data: { ...account, idToken: null } }),
        after: async (account) => {
          if (account.providerId === "google") {
            try {
              // Ensure Corsair tenant exists — token sync is handled by Corsair OAuth
              await ensureCorsairTenant(account.userId);
              console.log("[Auth Hook] Corsair tenant ensured for user:", account.userId);
            } catch (err) {
              console.error("[Auth Hook] Failed to setup Corsair tenant:", err);
            }
          }
        },
      },
      update: {
        before: async (account) => ({ data: { ...account, idToken: null } }),
      },
    },
  },

  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
      accessType: "online",
      prompt: "select_account",
      scope: [
        "profile",
        "email",
      ],
    },
  },
  plugins: [],
});
