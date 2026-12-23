# System Architecture

> Last updated: 2026-12-23. Neurosync combines mail, scheduling and an assistant in one Next.js app.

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

`src/server/corsair.ts` shares pending tenant setup and records provisioned IDs to avoid redundant setup. Unique database indexes prevent duplicate integration and tenant/account mappings. A conflicting insert can retry after the other process succeeds.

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
| 1     | Route and context | HTTP tRPC                     | Verify the Better Auth session and load the access role from PostgreSQL. Reject a mismatched client workspace ID. |
| 2     | timingMiddleware  | Public and protected          | Measure procedure execution around the downstream call.                                       |
| 3     | sessionMiddleware | Protected and admin           | Reject absent identity or role. |
| 4     | adminProcedure or workspaceProcedure | Admin or workspace | Require admin and write an audit record, or count successful feature requests. |
| 5     | authMiddleware | Google workspace | Provision and attach only the signed-in user's Corsair tenant. |
| 6     | Input parser      | Procedures with input schemas | Validate with Zod before the resolver.                                                        |
| 7     | Resolver          | Selected procedure            | Read or mutate data and return through SuperJSON.                                             |

## Server Architecture

### Layered Design

| Path                                                 | Responsibility                                                                                                      |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `src/app/api/`                                       | HTTP endpoints for tRPC, auth, integrations, webhooks and checkout. Standalone handlers implement their own checks. |
| `src/server/api/root.ts`                             | Registers Gmail, Calendar, assistant, billing, workspace, admin, and the public post example.                                          |
| `src/server/api/routers/`                            | Defines inputs and chooses database, provider or agent operations.                                                  |
| `src/server/agent.ts`                                | Builds tools around the tenant passed by the assistant router.                                                      |
| `src/server/db/index.ts` and `src/server/corsair.ts` | Share a Postgres connection. Development reuses the connection across hot reloads.                                  |

### Error Handling Strategy

tRPC exposes flattened Zod errors. Calendar listing can return an empty list with `authError`, so an empty list alone cannot confirm a free schedule. A failed Gmail detail fetch leaves the corresponding list item intact.

### Gmail consistency

Recognized mailbox filters can read cached labels. The primary inbox filter checks INBOX membership alone. Explicit refresh bypasses this path. A provider page token continues a live query. A database offset cannot continue a provider query, so a fallback from an incomplete later cache page may restart at the first live page.

After a provider label change, `modifyMessage` patches cached labels. A failed patch is logged and can leave an older view in the cache. No transaction spans Google and PostgreSQL.

### Assistant execution

`assistant.runPrompt` accepts a prompt and conversation ID. The server checks the user's AI-processing consent, loads history scoped to the authenticated user, and runs tools using that user's Corsair tenant. Two completed turns append atomically to the owner-scoped conversation record. A conversation deleted during processing is not recreated. Agent tracing and response storage are disabled.

## Client Architecture

### Data Flow

TanStack Query owns remote data. React state holds the active tab, message selection and forms. Tasks and conversations are stored in PostgreSQL. The query cache and tRPC client are recreated when the authenticated identity changes. Old shared personal-data storage keys are removed on startup.

### Component Organization

`src/app/_components/gmail-dashboard.tsx` coordinates tabs, queries and mutations. `assistant-panel.tsx` handles prompts, history and browser speech recognition. Landing page and theme components live in `src/components/`.

### Query Invalidation Strategy

The dashboard prefetches message details on hover and invalidates message lists and detail queries after changes. Connection changes invalidate webhook status. See [refresh intervals](system-design.md#scaling-and-limits).

## Security Model

### Authentication Flow

Better Auth verifies Google identity and issues a signed HTTP-only session cookie. Database hooks provision each user's Corsair tenant. Gmail and Calendar consent run separately. The connection route signs the Corsair OAuth state, user ID and session ID into an HTTP-only cookie. The callback verifies this signature against the current session before exchanging the authorization code.

### Authorization Model

Protected procedures require an authenticated database identity. Application records are filtered by that user ID and Corsair clients use the same tenant ID. The demo uses in-memory sample data. The separate admin page and admin tRPC router require the database access role. Their queries expose only account profiles, connection flags, session activity and application request counts. Administrative access attempts by authenticated users produce audit records. No admin resolver accesses private workspace content or Google credentials. Billing entitlement is separate from authorization.

### Input Validation

Zod constrains list sizes, prompt length, workspace identifiers, task statuses, administrator search, and payment signature input. Conversation history is loaded from the authenticated user's database record. Payment verification also requires an owned server-created order.

## Testing Strategy

`pnpm test:rbac` runs an assertion-based integration suite with temporary local database users and signed Better Auth session cookies. It exercises role restrictions, private task/conversation/cache isolation, OAuth state validation, admin projections and auditing. `pnpm typecheck` checks types. Real Google consent requires separate end-to-end testing with Google accounts.
