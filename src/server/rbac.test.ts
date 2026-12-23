import { strict as assert } from "node:assert";
import { randomUUID, createHmac } from "node:crypto";
import { makeSignature } from "better-auth/crypto";
import { and, eq, inArray } from "drizzle-orm";
import { NextRequest } from "next/server";
import { env } from "@/env";
import { auth } from "@/lib/auth";
import { conn, db } from "@/server/db";
import { adminAudit, assistantConversation, corsairAccounts, corsairEntities, corsairIntegrations, session, user, workspaceTask } from "@/server/db/schema";
import { appRouter } from "@/server/api/root";
import { corsair, ensureCorsairTenant } from "@/server/corsair";
import { createTRPCContext } from "@/server/api/trpc";
import { GET as connect } from "@/app/api/connect/route";
import { GET as callback } from "@/app/api/corsair-callback/route";
import { POST as webhook } from "@/app/api/webhooks/route";

async function main() {
  const hostname = new URL(env.DATABASE_URL).hostname;
  if (env.NODE_ENV === "production" || !["localhost", "127.0.0.1", "[::1]"].includes(hostname)) {
    throw new Error("Run RBAC integration tests against a local development database.");
  }

  const ids = [randomUUID(), randomUUID(), randomUUID()];
  const [first, second, administrator] = ids as [string, string, string];
  const now = new Date();
  const sessionIds = ids.map(() => randomUUID());
  const tokens = ids.map(() => randomUUID());
  const cookieName = (await auth.$context).authCookies.sessionToken.name;
  const headers = await Promise.all(tokens.map(async token => new Headers({
    cookie: `${cookieName}=${encodeURIComponent(token + "." + await makeSignature(token, env.BETTER_AUTH_SECRET))}`,
  })));
  const conversationId = randomUUID();
  const privateText = "private-content-fixture-" + randomUUID();
  const secretFixture = "credential-fixture-" + randomUUID();

  try {
    await db.insert(user).values(ids.map((id, index): typeof user.$inferInsert => ({
      id, name: "RBAC test fixture", email: `${id}@example.invalid`,
      emailVerified: true, role: index === 2 ? "admin" : "user",
      billingRole: index === 0 ? "admin" : "user", createdAt: now, updatedAt: now,
    })));
    await db.insert(session).values(ids.map((userId, index) => ({
      id: sessionIds[index]!, token: tokens[index]!, userId,
      expiresAt: new Date(now.getTime() + 3600000), createdAt: now, updatedAt: now,
    })));

    const anonymous = await createTRPCContext({ headers: new Headers({ cookie: "isDemoMode=true", "x-demo-mode": "true" }) });
    assert.equal(anonymous.userId, undefined);
    await assert.rejects(appRouter.createCaller(anonymous).workspace.tasks(), { code: "UNAUTHORIZED" });
    const contexts = await Promise.all(headers.map(headers => createTRPCContext({ headers })));
    assert.deepEqual(contexts.map(ctx => ctx.userId), ids);
    assert.deepEqual(contexts.map(ctx => ctx.role), ["user", "user", "admin"]);
    const [a, b, admin] = contexts.map(ctx => appRouter.createCaller(ctx)) as [
      ReturnType<typeof appRouter.createCaller>, ReturnType<typeof appRouter.createCaller>, ReturnType<typeof appRouter.createCaller>
    ];
    assert.equal((await a.billing.getUserPlan()).plan, "Pro");
    await assert.rejects(a.admin.overview(), { code: "FORBIDDEN" });
    await assert.rejects(b.admin.users({ page: 0, search: "" }), { code: "FORBIDDEN" });

    const spoof = new Headers(headers[0]);
    spoof.set("x-workspace-user", second);
    await assert.rejects(createTRPCContext({ headers: spoof }), { code: "UNAUTHORIZED" });

    const task = await a.workspace.createTask({ title: privateText });
    const otherTask = await b.workspace.createTask({ title: "Second user's task" });
    assert.deepEqual((await a.workspace.tasks()).map(row => row.id), [task.id]);
    assert.deepEqual((await b.workspace.tasks()).map(row => row.id), [otherTask.id]);
    assert.equal((await b.workspace.updateTask({ id: task.id, status: "Completed" })).updated, false);
    assert.equal((await admin.workspace.deleteTask({ id: task.id })).deleted, false);
    assert.equal((await a.workspace.tasks())[0]?.status, "Upcoming");

    await db.insert(assistantConversation).values({
      userId: first, id: conversationId, title: privateText,
      messages: [{ role: "user", content: privateText }],
    });
    assert.deepEqual(await b.workspace.conversations(), []);
    assert.deepEqual(await admin.workspace.conversations(), []);
    assert.equal((await admin.workspace.deleteConversation({ id: conversationId })).deleted, false);

    const [gmail] = await db.select({ id: corsairIntegrations.id }).from(corsairIntegrations)
      .where(eq(corsairIntegrations.name, "gmail"));
    if (gmail) {
      await ensureCorsairTenant(first);
      await corsair.withTenant(first).gmail.keys.set_access_token(secretFixture);
      const [gmailAccount] = await db.select({ id: corsairAccounts.id, config: corsairAccounts.config }).from(corsairAccounts).where(and(eq(corsairAccounts.tenantId, first), eq(corsairAccounts.integrationId, gmail.id)));
      assert.ok(gmailAccount);
      assert.ok(!JSON.stringify(gmailAccount.config).includes(secretFixture));
      const accountId = gmailAccount.id;
      const messageId = randomUUID();
      await db.insert(corsairEntities).values({ id: randomUUID(), accountId, entityId: messageId, entityType: "messages", version: "1", data: { snippet: privateText, payload: { body: { data: "fixture" } } } });
      assert.equal((await a.gmail.getMessage({ id: messageId })).snippet, privateText);
      await assert.rejects(b.gmail.getMessage({ id: messageId }));
      await assert.rejects(admin.gmail.getMessage({ id: messageId }));
    }
    await assert.rejects(b.assistant.runPrompt({ conversationId: randomUUID(), prompt: "Do not send to model" }), { code: "FORBIDDEN" });

    await admin.admin.overview();
    const profiles = await admin.admin.users({ search: first, page: 0 });
    assert.equal(profiles.rows.length, 1);
    assert.equal(profiles.rows[0]?.id, first);
    assert.equal(profiles.rows[0]?.active, true);
    assert.equal(profiles.rows[0]?.gmailConnected, !!gmail);
    assert.equal(profiles.rows[0]?.requestsLast30Days && profiles.rows[0].requestsLast30Days > 0, true);
    assert.ok(!JSON.stringify(profiles).includes(privateText));
    assert.ok(!JSON.stringify(profiles).includes(secretFixture));
    assert.deepEqual(Object.keys(appRouter._def.procedures).filter(path => path.startsWith("admin.")).sort(), ["admin.overview", "admin.users"]);
    const audits = await db.select().from(adminAudit).where(inArray(adminAudit.actorId, ids));
    assert.ok(audits.some(row => row.actorId === administrator && row.allowed && row.action === "admin.users"));
    assert.ok(audits.some(row => row.actorId === first && !row.allowed));

    const origin = env.NEXT_PUBLIC_APP_URL;
    assert.equal((await connect(new NextRequest(new URL("/api/connect?plugin=gmail", origin)))).status, 401);
    const oauthState = randomUUID();
    const signature = createHmac("sha256", env.BETTER_AUTH_SECRET)
      .update(JSON.stringify([oauthState, first, sessionIds[0]])).digest("hex");
    const switched = new Headers(headers[1]);
    switched.set("cookie", switched.get("cookie") + "; oauth_state=" + signature);
    assert.equal((await callback(new NextRequest(new URL(`/api/corsair-callback?code=fake&state=${oauthState}`, origin), { headers: switched }))).status, 400);
    assert.equal((await webhook(new NextRequest(new URL("/api/webhooks", origin), { method: "POST" }))).status, env.NODE_ENV === "development" ? 401 : 503);

    await auth.api.updateUser({ headers: headers[0]!, body: { name: "RBAC fixture updated", role: "admin" } as never });
    const [identity] = await db.select({ role: user.role }).from(user).where(eq(user.id, first));
    assert.equal(identity?.role, "user");

    assert.equal((await a.workspace.deleteTask({ id: task.id })).deleted, true);
    assert.equal((await a.workspace.deleteConversation({ id: conversationId })).deleted, true);
    assert.equal((await db.select().from(workspaceTask).where(and(eq(workspaceTask.userId, second), eq(workspaceTask.id, otherTask.id)))).length, 1);
    console.log("PASS: signed sessions, role enforcement, paid-user isolation, tenant data isolation, admin projection, audit logging, OAuth state binding, and role escalation prevention.");
  } finally {
    await db.delete(corsairAccounts).where(inArray(corsairAccounts.tenantId, ids));
    await db.delete(adminAudit).where(inArray(adminAudit.actorId, ids));
    await db.delete(user).where(inArray(user.id, ids));
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => conn.end());
