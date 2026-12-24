import { createTRPCRouter, sessionProcedure } from "@/server/api/trpc";
import { user } from "@/server/db/schema";
import { eq } from "drizzle-orm";
import { env } from "@/env";

export const billingRouter = createTRPCRouter({
  getUserPlan: sessionProcedure.query(async ({ ctx }) => {
    const dbUser = await ctx.db
      .select({ role: user.role, billingRole: user.billingRole })
      .from(user)
      .where(eq(user.id, ctx.userId))
      .limit(1)
      .then((rows) => rows[0]);

    return {
      role: dbUser?.role ?? "user",
      plan: dbUser?.billingRole === "admin" ? "Pro" : "Starter/Free",
      checkoutAvailable: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET),
    };
  }),
});
