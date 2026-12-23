# System Architecture

> Last updated: 2026-12-21. Neurosync combines mail, scheduling and an assistant in one Next.js app.

---

## High-Level Overview

```mermaid
flowchart TD
    UI[React dashboard] --> RPC[tRPC routers]
    UI --> HTTP[OAuth and payment handlers]
    RPC --> DB[Drizzle]
    HTTP --> DB
    RPC --> Agent[OpenAI agent]
    Agent --> Tenant[Corsair tenant]
    RPC --> Tenant
    Tenant --> Google[Gmail and Calendar]
```

The root `ARCHITECTURE.md` describes an earlier design. The current implementation uses Better Auth in `src/lib/auth.ts` and the OpenAI Agents SDK in `src/server/agent.ts`. See [system design](system-design.md) for service boundaries.

## Technology Choices and Trade-offs

### Tenant provisioning

`src/server/api/trpc.ts` records provisioned IDs to avoid repeating setup on every request.

**Trade-off accepted:** Each process keeps its own set. A fresh process repeats setup, and the set has no eviction policy.

## Request Lifecycle

A request for the inbox follows this path.

```mermaid
sequenceDiagram
    participant UI as Dashboard
    participant API as tRPC
    participant DB as PostgreSQL
    participant G as Gmail via Corsair
    UI->>API: gmail.listMessages
    API->>API: Resolve identity, time call, scope tenant, validate input
    opt Eligible mailbox and cursor
        API->>DB: Read labeled messages for account
    end
    alt Cache satisfies request
        API-->>UI: Rows and database cursor
    else Live read
        API->>G: List IDs and fetch message details
        G-->>API: Messages and page token
        opt Account found
            API->>DB: Cache messages
        end
        API-->>UI: Messages and provider cursor
    end
```

### Middleware Stack

| Order | Stage             | Scope                         | Purpose                                                                                       |
| ----- | ----------------- | ----------------------------- | --------------------------------------------------------------------------------------------- |
| 1     | Route and context | HTTP tRPC                     | Pass request headers to Better Auth, resolve demo fallback if applicable and attach database. |
| 2     | timingMiddleware  | Public and protected          | Measure procedure execution around the downstream call.                                       |
| 3     | authMiddleware    | Protected                     | Reject absent user ID, provision if needed and attach `corsair.withTenant`.                   |
| 4     | Input parser      | Procedures with input schemas | Validate with Zod before the resolver.                                                        |
| 5     | Resolver          | Selected procedure            | Read or mutate data and return through SuperJSON.                                             |

## Server Architecture

### Layered Design

| Path                                                 | Responsibility                                                                                                      |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `src/app/api/`                                       | HTTP endpoints for tRPC, auth, integrations, webhooks and checkout. Standalone handlers implement their own checks. |
| `src/server/api/root.ts`                             | Registers gmail, calendar, assistant, billing and the public post example.                                          |
| `src/server/api/routers/`                            | Defines inputs and chooses database, provider or agent operations.                                                  |
| `src/server/agent.ts`                                | Builds tools around the tenant passed by the assistant router.                                                      |
| `src/server/db/index.ts` and `src/server/corsair.ts` | Share a Postgres connection. Development reuses the connection across hot reloads.                                  |

### Error Handling Strategy

tRPC exposes flattened Zod errors. Calendar listing can return an empty list with `authError`, so an empty list alone cannot confirm a free schedule. A failed Gmail detail fetch leaves the corresponding list item intact.

### Gmail consistency

Recognized mailbox filters can read cached labels. The primary inbox filter checks INBOX membership alone. Explicit refresh bypasses this path. A provider page token continues a live query. A database offset cannot continue a provider query, so a fallback from an incomplete later cache page may restart at the first live page.

After a provider label change, `modifyMessage` patches cached labels. A failed patch is logged and can leave an older view in the cache. No transaction spans Google and PostgreSQL.

### Assistant execution

`assistant.runPrompt` accepts a prompt and optional user/assistant turns. The server builds the message list and awaits the agent result. Tools can search, send and archive mail, list events and create meetings. The agent receives the same tenant as the calling procedure.

## Client Architecture

### Data Flow

TanStack Query owns remote data. React state holds the active tab, message selection and forms. The assistant panel saves sessions under `neurosync_chat_sessions` in browser storage. This key has no user ID.

### Component Organization

`src/app/_components/gmail-dashboard.tsx` coordinates tabs, queries and mutations. `assistant-panel.tsx` handles prompts, history and browser speech recognition. Landing page and theme components live in `src/components/`.

### Query Invalidation Strategy

The dashboard prefetches message details on hover and invalidates message lists and detail queries after changes. Connection changes invalidate webhook status. See [refresh intervals](system-design.md#scaling-and-limits).

## Security Model

### Authentication Flow

Better Auth handles Google identity. Its database hooks attempt Corsair setup. Gmail and Calendar consent run separately. The integration callback compares the returned state with an HTTP-only cookie before processing the code and clears the cookie on success.

### Authorization Model

Protected procedures require a resolved ID. Demo requests can resolve a shared database identity without a signed-in session. The public post example has no authentication middleware. The connection, setup and webhook handlers have separate limitations listed in [known issues](documentation.md#known-issues).

### Input Validation

Zod constrains list sizes and prompt length. History roles are restricted to user and assistant. The history array has no explicit length limit. Payment handlers parse JSON independently of tRPC.

## Testing Strategy

`src/server/test.ts` is a manual calendar call with empty headers. It provides no session for the protected procedure and catches errors. No assertion-based test suite was found. `pnpm check` runs lint and type checking.
