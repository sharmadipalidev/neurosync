import { createAuthClient } from "better-auth/react";
import { toast } from "sonner";
import { env } from "@/env";

export const authClient = createAuthClient({
  baseURL:
    typeof window !== "undefined"
      ? window.location.origin
      : env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
});

export const { signIn, signOut, useSession } = authClient;
export async function signInWithGoogle() {
  const { error } = await signIn.social({
    provider: "google",
    callbackURL: "/gmail",
  });
  if (error)
    toast.error(error.message || "Google sign-in failed. Please try again.");
}
