import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

import { conn } from "@/server/db";

const handlers = toNextJsHandler(auth);

async function checkDatabase() {
  try {
    await conn`select 1`;
  } catch (cause) {
    throw new Error("Database connection failed", { cause });
  }
}

export async function POST(request: Request) {
  if (new URL(request.url).pathname.endsWith("/sign-in/social")) {
    try {
      await checkDatabase();
    } catch (error) {
      console.error(error);
      return Response.json(
        {
          message:
            "Cannot sign in because the database is unavailable. Please try again later.",
        },
        { status: 503 },
      );
    }
  }
  return handlers.POST(request);
}

export async function GET(request: Request) {
  if (new URL(request.url).pathname.endsWith("/callback/google")) {
    try {
      await checkDatabase();
    } catch (error) {
      console.error(error);
      return new Response(
        "Cannot complete sign-in because the database is unavailable. Please try again later.",
        { status: 503 },
      );
    }
  }
  return handlers.GET(request);
}
