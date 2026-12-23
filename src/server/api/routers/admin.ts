import { z } from "zod";
import { ilike, or, sql } from "drizzle-orm";
import { adminProcedure, createTRPCRouter } from "@/server/api/trpc";
import { appUsage, user } from "@/server/db/schema";

// The database returns booleans and application-owned metadata only.
// Explicit SQL aliases keep the correlated subqueries qualified inside Drizzle selections.
const active = sql<boolean>`exists (select 1 from "session" as s where s.user_id = "user".id and s.expires_at > now())`;
const connected = (plugin: "gmail" | "googlecalendar") => sql<boolean>`exists (
  select 1 from corsair_accounts as ca
  inner join corsair_integrations as ci on ca.integration_id = ci.id
  where ca.tenant_id = "user".id and ci.name = ${plugin}
    and ca.config ? 'access_token'
)`;
const recentUsage = sql<number>`coalesce((select sum(au.count) from app_usage as au
  where au.user_id = "user".id and au.day >= (now() at time zone 'UTC')::date - 29), 0)::int`;

export const adminRouter = createTRPCRouter({
  overview: adminProcedure.query(async ({ ctx }) => {
    const [totals] = await ctx.db.select({
      total: sql<number>`count(*)::int`,
      active: sql<number>`count(*) filter (where ${active})::int`,
      gmail: sql<number>`count(*) filter (where ${connected("gmail")})::int`,
      calendar: sql<number>`count(*) filter (where ${connected("googlecalendar")})::int`,
    }).from(user);
    const usage = await ctx.db.select({
      feature: appUsage.feature, count: sql<number>`sum(${appUsage.count})::int`,
    }).from(appUsage).where(sql`${appUsage.day} >= (now() at time zone 'UTC')::date - 29`).groupBy(appUsage.feature);
    return { ...totals!, usage };
  }),
  users: adminProcedure.input(z.object({
    page: z.number().int().min(0).default(0), search: z.string().trim().max(200).default(""),
  })).query(async ({ ctx, input }) => {
    const filter = input.search ? or(ilike(user.name, `%${input.search}%`), ilike(user.email, `%${input.search}%`)) : undefined;
    const [count] = await ctx.db.select({ total: sql<number>`count(*)::int` }).from(user).where(filter);
    const rows = await ctx.db.select({
      id: user.id, name: user.name, email: user.email, role: user.role,
      createdAt: user.createdAt, emailVerified: user.emailVerified,
      active, gmailConnected: connected("gmail"), calendarConnected: connected("googlecalendar"),
      requestsLast30Days: recentUsage,
    }).from(user).where(filter).orderBy(user.email, user.id).limit(25).offset(input.page * 25);
    return { rows, total: count?.total ?? 0 };
  }),
});
