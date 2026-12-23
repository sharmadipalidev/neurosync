import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { createTRPCRouter, sessionProcedure, workspaceProcedure } from "@/server/api/trpc";
import { assistantConversation, user, workspaceTask } from "@/server/db/schema";

export const workspaceRouter = createTRPCRouter({
  tasks: workspaceProcedure.query(({ ctx }) => ctx.db.select({
    id: workspaceTask.id, title: workspaceTask.title, status: workspaceTask.status, createdAt: workspaceTask.createdAt,
  }).from(workspaceTask).where(eq(workspaceTask.userId, ctx.userId)).orderBy(desc(workspaceTask.createdAt))),
  createTask: workspaceProcedure.input(z.object({ title: z.string().trim().min(1).max(500) })).mutation(async ({ ctx, input }) => {
    const [task] = await ctx.db.insert(workspaceTask).values({
      userId: ctx.userId, id: randomUUID(), title: input.title,
    }).returning({ id: workspaceTask.id, title: workspaceTask.title, status: workspaceTask.status, createdAt: workspaceTask.createdAt });
    return task!;
  }),
  updateTask: workspaceProcedure.input(z.object({
    id: z.string().uuid(), status: z.enum(["In progress", "Completed", "Upcoming"]),
  })).mutation(async ({ ctx, input }) => {
    const rows = await ctx.db.update(workspaceTask).set({ status: input.status })
      .where(and(eq(workspaceTask.userId, ctx.userId), eq(workspaceTask.id, input.id))).returning({ id: workspaceTask.id });
    return { updated: rows.length === 1 };
  }),
  deleteTask: workspaceProcedure.input(z.object({ id: z.string().uuid() })).mutation(async ({ ctx, input }) => {
    const rows = await ctx.db.delete(workspaceTask)
      .where(and(eq(workspaceTask.userId, ctx.userId), eq(workspaceTask.id, input.id))).returning({ id: workspaceTask.id });
    return { deleted: rows.length === 1 };
  }),
  conversations: workspaceProcedure.query(({ ctx }) => ctx.db.select({
    id: assistantConversation.id, title: assistantConversation.title,
    messages: assistantConversation.messages, updatedAt: assistantConversation.updatedAt,
  }).from(assistantConversation).where(eq(assistantConversation.userId, ctx.userId)).orderBy(desc(assistantConversation.updatedAt))),
  deleteConversation: workspaceProcedure.input(z.object({ id: z.string().uuid() })).mutation(async ({ ctx, input }) => {
    const rows = await ctx.db.delete(assistantConversation)
      .where(and(eq(assistantConversation.userId, ctx.userId), eq(assistantConversation.id, input.id)))
      .returning({ id: assistantConversation.id });
    return { deleted: rows.length === 1 };
  }),
  aiConsent: sessionProcedure.query(async ({ ctx }) => {
    const [identity] = await ctx.db.select({ consentAt: user.aiConsentAt }).from(user).where(eq(user.id, ctx.userId));
    return { consentAt: identity?.consentAt ?? null };
  }),
  setAiConsent: sessionProcedure.input(z.object({ accepted: z.boolean() })).mutation(async ({ ctx, input }) => {
    const consentAt = input.accepted ? new Date() : null;
    await ctx.db.update(user).set({ aiConsentAt: consentAt }).where(eq(user.id, ctx.userId));
    return { consentAt };
  }),
});
