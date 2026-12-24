import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { env } from "@/env";
import { auth } from "@/lib/auth";
import { db } from "@/server/db";
import { billingOrder } from "@/server/db/schema";



export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }


  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    return NextResponse.json({ error: "Payment gateway is not configured" }, { status: 503 });
  }

  try {
    const razorpay = new Razorpay({
      key_id: env.RAZORPAY_KEY_ID,
      key_secret: env.RAZORPAY_KEY_SECRET,
    });

    const order = await razorpay.orders.create({
      amount: 19900,
      currency: "INR",
      receipt: `receipt_${Date.now()}`,
    });

    await db.insert(billingOrder).values({ id: order.id, userId: session.user.id });
    return NextResponse.json({
      key_id: env.RAZORPAY_KEY_ID,
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
    });
  } catch (error) {
    console.error("Error creating Razorpay order:", error);
    return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
  }
}
