import { NextResponse } from "next/server";

// Integration configuration is initialized automatically during authenticated connection.
export async function GET() {
  return NextResponse.json({ error: "This setup endpoint has been retired. Connect Google from your workspace." }, { status: 410 });
}
