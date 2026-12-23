import { NextResponse } from "next/server";
import crypto from "crypto";
import { env } from "@/env";
import { auth } from "@/lib/auth";
import { db } from "@/server/db";
import { billingOrder, user } from "@/server/db/schema";
import { and, eq } from "drizzle-orm";
import { z } from "zod";



export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payment = z.object({ razorpay_order_id: z.string().min(1), razorpay_payment_id: z.string().min(1), razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/i) }).safeParse(await req.json().catch(() => null));
  if (!payment.success) return NextResponse.json({ error: "Invalid payment" }, { status: 400 });
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = payment.data;

  if (!env.RAZORPAY_KEY_SECRET) {
    return NextResponse.json({ error: "Payment gateway is not configured" }, { status: 503 });
  }

  const generatedSignature = crypto
    .createHmac("sha256", env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  const sigBuf = Buffer.from(razorpay_signature, "hex");
  const genBuf = Buffer.from(generatedSignature, "hex");

  const isValid = sigBuf.length === genBuf.length && crypto.timingSafeEqual(sigBuf, genBuf);

  if (!isValid) {
    return NextResponse.json({ error: "Invalid payment signature" }, { status: 400 });
  }

  const verified = await db.transaction(async tx => {
    const [order] = await tx.update(billingOrder).set({ verifiedAt: new Date() })
      .where(and(eq(billingOrder.id, razorpay_order_id), eq(billingOrder.userId, session.user.id))).returning({ id: billingOrder.id });
    if (!order) return false;
    await tx.update(user).set({ billingRole: "admin" }).where(eq(user.id, session.user.id));
    return true;
  });
  if (!verified) return NextResponse.json({ error: "Order not found" }, { status: 403 });

  return NextResponse.json({ success: true, message: "Payment verified successfully" });
}
