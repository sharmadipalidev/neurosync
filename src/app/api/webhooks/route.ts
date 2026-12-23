import { processWebhook } from "corsair";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { corsair } from "@/server/corsair";
import { auth } from "@/lib/auth";
import { env } from "@/env";

export async function POST(request: NextRequest) {
  // Only authenticated local test dispatch is supported. External delivery needs verified provider identity and subscription ownership.
  if (env.NODE_ENV !== "development") return NextResponse.json({ error: "Webhook delivery is not configured" }, { status: 503 });
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headers[key] = value;
  });

  const contentType = request.headers.get("content-type");

  let body: string | Record<string, unknown>;

  if (contentType?.includes("application/json")) {
    body = await request.json();
  } else {
    const text = await request.text();
    body = text && text.trim() ? text : {};
  }

  const tenantId = session.user.id;

  const result = await processWebhook(corsair, headers, body, { tenantId });

  console.info("Plugin Processed:", result.plugin, result.action);

  // Build response headers (e.g. Asana X-Hook-Secret handshake)
  // any/unknown cast needed since responseHeaders is a newer field not yet in the installed type definitions
  const responseHeaders = result.responseHeaders;
  const nextHeaders = new Headers();
  if (responseHeaders) {
    for (const [key, value] of Object.entries(responseHeaders)) {
      nextHeaders.set(key, value);
    }
  }

  // Handle case where no webhook matched
  if (!result.response) {
    return NextResponse.json(
      {
        success: false,
        message: "No matching webhook handler found",
      },
      { status: 404 },
    );
  }

  if (result.response !== undefined) {
    return NextResponse.json(result.response, { headers: nextHeaders });
  }

  // Webhook processed successfully, but no data to return to sender
  return new NextResponse(null, { status: 200, headers: nextHeaders });
}

export async function GET() {
  return NextResponse.json({
    status: env.NODE_ENV === "development" ? "local test" : "not configured",
    message: "External provider webhook delivery requires verified subscription routing",
    timestamp: new Date().toISOString(),
  });
}


// https://frying-creatable-poem.ngrok-free.dev/api/webhooks