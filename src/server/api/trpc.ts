/**
 * YOU PROBABLY DON'T NEED TO EDIT THIS FILE, UNLESS:
 * 1. You want to modify request context (see Part 1).
 * 2. You want to create a new middleware or type of procedure (see Part 3).
 *
 * TL;DR - This is where all the tRPC server stuff is created and plugged in. The pieces you will
 * need to use are documented accordingly near the end.
 */
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { ZodError } from "zod";
import { getIdentity, auditAdminAccess } from "@/server/authorization";


import { db } from "@/server/db";
import { corsair, ensureCorsairTenant } from "@/server/corsair";
import { appUsage } from "@/server/db/schema";
import { sql } from "drizzle-orm";


/**
 * 1. CONTEXT
 *
 * This section defines the "contexts" that are available in the backend API.
 *
 * These allow you to access things when processing a request, like the database, the session, etc.
 *
 * This helper generates the "internals" for a tRPC context. The API handler and RSC clients each
 * wrap this and provides the required context.
 *
 * @see https://trpc.io/docs/server/context
 */
export const createTRPCContext = async (opts: { headers: Headers }) => {
  const identity = await getIdentity(opts.headers);
  const expectedUser = opts.headers.get("x-workspace-user");
  if (expectedUser && expectedUser !== (identity?.id ?? "anonymous")) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Your account changed. Refresh and try again." });
  }
  return { db, userId: identity?.id, role: identity?.role, ...opts };
};

/**
 * 2. INITIALIZATION
 *
 * This is where the tRPC API is initialized, connecting the context and transformer. We also parse
 * ZodErrors so that you get typesafety on the frontend if your procedure fails due to validation
 * errors on the backend.
 */
const t = initTRPC.context<typeof createTRPCContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError:
          error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

/**
 * Create a server-side caller.
 *
 * @see https://trpc.io/docs/server/server-side-calls
 */
export const createCallerFactory = t.createCallerFactory;

/**
 * 3. ROUTER & PROCEDURE (THE IMPORTANT BIT)
 *
 * These are the pieces you use to build your tRPC API. You should import these a lot in the
 * "/src/server/api/routers" directory.
 */

/**
 * This is how you create new routers and sub-routers in your tRPC API.
 *
 * @see https://trpc.io/docs/router
 */
export const createTRPCRouter = t.router;

/**
 * Middleware for timing procedure execution and adding an artificial delay in development.
 *
 * You can remove this if you don't like it, but it can help catch unwanted waterfalls by simulating
 * network latency that would occur in production but not in local development.
 */
const timingMiddleware = t.middleware(async ({ next, path }) => {
  const start = Date.now();

  const result = await next();

  const end = Date.now();
  console.log(`[TRPC] ${path} took ${end - start}ms to execute`);

  return result;
});

/**
 * Public (unauthenticated) procedure
 *
 * This is the base piece you use to build new queries and mutations on your tRPC API. It does not
 * guarantee that a user querying is authorized, but you can still access user session data if they
 * are logged in.
 */
export const publicProcedure = t.procedure.use(timingMiddleware);

/**
 * Middleware that enforces better-auth and provides a tenant-scoped Corsair client.
 *
 * Each user ID becomes a Corsair tenant — giving each user isolated
 * Google credentials and API access. OAuth tokens are managed by Corsair
 * internally after the user connects via /api/connect.
 */
const sessionMiddleware = t.middleware(({ ctx, next }) => {
  if (!ctx.userId || !ctx.role) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Sign in to access this resource." });
  }
  return next({ ctx: { ...ctx, userId: ctx.userId, role: ctx.role } });
});

export const sessionProcedure = publicProcedure.use(sessionMiddleware);

// Only record feature and date, never request inputs, content, or credentials.
export const workspaceProcedure = sessionProcedure.use(async ({ ctx, path, next }) => {
  const result = await next();
  if (result.ok) {
    const feature = path.split(".")[0] ?? "workspace";
    const day = new Date().toISOString().slice(0, 10);
    await ctx.db.insert(appUsage).values({ userId: ctx.userId, feature, day, count: 1 })
      .onConflictDoUpdate({ target: [appUsage.userId, appUsage.day, appUsage.feature], set: { count: sql`${appUsage.count} + 1` } })
      .catch(() => console.error("Unable to record feature usage"));
  }
  return result;
});

export const adminProcedure = sessionProcedure.use(async ({ ctx, path, next }) => {
  const allowed = ctx.role === "admin";
  await auditAdminAccess(ctx.userId, path, allowed);
  if (!allowed) throw new TRPCError({ code: "FORBIDDEN", message: "Administrator access required." });
  return next();
});

const authMiddleware = workspaceProcedure.use(async ({ ctx, next }) => {
  await ensureCorsairTenant(ctx.userId);

  // Get a tenant-scoped Corsair client for this user
  const tenant = corsair.withTenant(ctx.userId);

  return next({
    ctx: {
      ...ctx,
      userId: ctx.userId,
      tenant,
    },
  });
});

/**
 * Protected procedure — requires better-auth + Corsair tenant provisioning.
 * Provides `ctx.tenant` (tenant-scoped Corsair client) for Gmail/Calendar API calls.
 *
 * If a user hasn't connected their Google account yet via /api/connect?plugin=gmail,
 * Corsair will return an auth-missing error. The frontend should catch this and
 * redirect the user to /api/connect?plugin=gmail to authorize.
 */
export const protectedProcedure = authMiddleware;
