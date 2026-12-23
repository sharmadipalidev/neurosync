import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";
import { runAssistantPrompt } from "@/server/agent";
import { assistantConversation, user } from "@/server/db/schema";

export const assistantRouter = createTRPCRouter({
  runPrompt: protectedProcedure.input(z.object({
    prompt: z.string().trim().min(1).max(4000),
    conversationId: z.string().uuid(),
  })).mutation(async ({ ctx, input }) => {
    const [identity] = await ctx.db.select({ consentAt: user.aiConsentAt })
      .from(user).where(eq(user.id, ctx.userId));
    if (!identity?.consentAt) throw new TRPCError({ code: "FORBIDDEN", message: "Enable AI data processing in the assistant first." });

    await ctx.db.insert(assistantConversation).values({
      userId: ctx.userId, id: input.conversationId, title: input.prompt.slice(0, 40),
    }).onConflictDoNothing({ target: [assistantConversation.userId, assistantConversation.id] });
    const [conversation] = await ctx.db.select({ messages: assistantConversation.messages })
      .from(assistantConversation).where(and(
        eq(assistantConversation.userId, ctx.userId),
        eq(assistantConversation.id, input.conversationId),
      ));
    if (!conversation) throw new TRPCError({ code: "NOT_FOUND" });
    const result = await runAssistantPrompt(input.prompt, ctx.tenant, conversation.messages);
    const turns = [
      { role: "user" as const, content: input.prompt },
      { role: "assistant" as const, content: result.output },
    ];
    const [saved] = await ctx.db.update(assistantConversation).set({
      messages: sql`${assistantConversation.messages} || ${JSON.stringify(turns)}::jsonb`, updatedAt: new Date(),
    }).where(and(eq(assistantConversation.userId, ctx.userId), eq(assistantConversation.id, input.conversationId))).returning({
      id: assistantConversation.id, title: assistantConversation.title,
      messages: assistantConversation.messages, updatedAt: assistantConversation.updatedAt,
    });
    if (!saved) throw new TRPCError({ code: "NOT_FOUND", message: "This conversation was deleted while the assistant was running." });
    return saved;
  }),
});
