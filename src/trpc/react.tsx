"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { httpBatchStreamLink } from "@trpc/client";
import { createTRPCReact } from "@trpc/react-query";
import { type inferRouterInputs, type inferRouterOutputs } from "@trpc/server";
import { useEffect, useMemo } from "react";
import { useSession } from "@/lib/auth-client";
import SuperJSON from "superjson";

import { type AppRouter } from "@/server/api/root";
import { createQueryClient } from "./query-client";

export const api = createTRPCReact<AppRouter>();

/**
 * Inference helper for inputs.
 *
 * @example type HelloInput = RouterInputs['example']['hello']
 */
export type RouterInputs = inferRouterInputs<AppRouter>;

/**
 * Inference helper for outputs.
 *
 * @example type HelloOutput = RouterOutputs['example']['hello']
 */
export type RouterOutputs = inferRouterOutputs<AppRouter>;

export function TRPCReactProvider(props: { children: React.ReactNode }) {
  const { data: session } = useSession();
  useEffect(() => {
    // Retire the shared, pre-RBAC personal-data keys without assigning them to an account.
    try {
      localStorage.removeItem("neurosync_chat_sessions");
      localStorage.removeItem("neurosync_recent_tasks");
    } catch { /* Browser storage may be unavailable. */ }
  }, []);
  const identity = session?.user.id ?? "anonymous";
  const queryClient = useMemo(() => createQueryClient(), [identity]);

  const trpcClient = useMemo(() =>
    api.createClient({
      links: [
        httpBatchStreamLink({
          transformer: SuperJSON,
          url: getBaseUrl() + "/api/trpc",
          headers: () => {
            const headers: Record<string, string> = {
              "x-trpc-source": "nextjs-react",
              "x-workspace-user": identity,
            };

            return headers;
          },
        }),
      ],
    }), [identity]
  );

  return (
    <QueryClientProvider key={identity} client={queryClient}>
      <api.Provider client={trpcClient} queryClient={queryClient}>
        {props.children}
      </api.Provider>
    </QueryClientProvider>
  );
}

function getBaseUrl() {
  if (typeof window !== "undefined") return window.location.origin;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return `http://localhost:${process.env.PORT ?? 3000}`;
}
