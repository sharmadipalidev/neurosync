# System Design

> Last updated: 2026-12-23. Runtime boundaries, local setup and operational limits for Neurosync.

## Deployable Units

| Unit                 | Runtime         | Host                                  | Entry point                                    |
| -------------------- | --------------- | ------------------------------------- | ---------------------------------------------- |
| Web and API          | Next.js on Node | Local host or Compose app             | `pnpm dev` locally, `pnpm start` after a build |
| Database             | PostgreSQL      | Compose postgres or configured server | `DATABASE_URL`                                 |
| Optional database UI | Drizzle Studio  | Compose studio                        | `pnpm run db:studio`                           |
| Optional tunnel      | ngrok           | Compose ngrok                         | Forwards to app port 3000                      |

## Topology

```mermaid
flowchart TD
    Browser --> App[Next.js]
    Browser --> Checkout[Razorpay Checkout]
    App --> Checkout
    App --> DB[(PostgreSQL)]
    Studio --> DB
    App --> Auth[Google sign-in]
    App --> Corsair[Corsair SDK]
    Corsair --> DB
    Corsair --> Google[Gmail and Calendar]
    App --> OpenAI
```

## External Services

| Service         | Role                | Trust boundary                                                          | Failure behaviour                                                         |
| --------------- | ------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Google identity | Sign-in             | Better Auth handles the OAuth callback.                                 | Without a valid session, protected calls fail.                 |
| Google APIs     | Mail and events     | Corsair uses tenant credentials.                                        | Invalid callback state returns 400. Calendar reads expose an error field. |
| OpenAI          | Assistant           | Server checks AI consent and supplies user-owned conversation context and tool results.                  | Missing API key throws before the run.                                    |
| Razorpay        | Orders and checkout | Browser receives checkout details. Server checks payment signature and order ownership. | Missing configuration returns 503. Invalid signatures return 400.         |

## Request Routing

Next.js serves `/`, `/onboarding`, `/gmail`, `/admin`, `/privacy` and `/docs`. Scalar loads `/openapi.json`. The Next config declares no rewrites or proxy. The optional tunnel exposes the app, including its API routes.

| Path                                          | Handler                                                                             |
| --------------------------------------------- | ----------------------------------------------------------------------------------- |
| `/api/auth/[...all]`                          | Better Auth GET and POST                                                            |
| `/api/trpc/[trpc]`                            | Typed procedure requests                                                            |
| `/api/connect` and `/api/corsair-callback`    | Start consent and process the redirect to `/gmail`                                  |
| `/api/debug-set`                              | Retired endpoint, returns 410; authenticated connect configures both plugins                                    |
| `/api/webhooks`                               | GET health response; POST is development-only and requires a session. Production delivery requires verified provider subscription mapping. |
| `/api/create-order` and `/api/verify-payment` | Create an order and check checkout results                                          |

## Local Development Stack

Use [the setup sequence](documentation.md#running-locally) to run only PostgreSQL in Docker. Compose maps PostgreSQL to 5432, Studio to 4983 and the tunnel inspector to 4040. The `postgres_data` volume persists the database. The optional app and Studio containers mount the repository and install packages at startup.

## Environment and Secrets

| Scope                                    | Variable names                                                                                  |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Required server settings in `src/env.js` | `DATABASE_URL`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `CORSAIR_KEK` |
| Optional at startup                      | `OPENAI_API_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`                                      |
| Browser-visible                          | `NEXT_PUBLIC_APP_URL` required, `NEXT_PUBLIC_RAZORPAY_KEY_ID` optional                          |
| Runtime and build                        | `NODE_ENV`, `SKIP_ENV_VALIDATION`, `APP_URL`, `VERCEL_URL`, `PORT`                              |
| Compose                                  | `DB_PASSWORD`, `NGROK_AUTHTOKEN`                                                                |

Keep `APP_URL` aligned with `NEXT_PUBLIC_APP_URL` for OAuth redirects. The connection route reads the former outside the validated schema. No separate staging configuration was found.

## Scaling and Limits

| Control                         | Value from code                                                                                             |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Dashboard polling while enabled | Category counts every 5 s, overview every 10 s, connection status and calendar every 30 s, quota every 60 s |
| Query stale times               | 30 s default, 15 min for labels and counts, 5 min for calendar and selected message                         |
| OAuth state cookie              | 10 min                                                                                                      |
| Mail and draft list size        | 15 by default, maximum 50                                                                                   |
| Calendar list size              | 100 by default, maximum 2500                                                                                |
| Assistant prompt                | 1 to 4000 characters after trimming                                                                         |

A cold inbox can issue a list request followed by a parallel detail request per message. Category counts also run multiple calls. These are candidates for measuring provider traffic first. There is no load test establishing the first bottleneck. Cached mailbox reads filter JSON labels and sort by a computed date without a matching index.

## Reliability

The server retries tenant setup on a protected request if the tenant has yet to enter the local set. Cache read errors allow live Gmail reads. Local authenticated webhook tests dispatch inline. Production delivery is disabled until verified routing exists. Payment orders are stored by owner and verified transactionally. Usage counters and admin audits persist in PostgreSQL. No scheduled backup or application queue is configured in this repository.

## Deployment Pipeline

`pnpm build` sets `SKIP_ENV_VALIDATION` inline. `next.config.js` skips lint and type failures during builds. Run `pnpm typecheck` and `pnpm test:rbac` separately. Apply the schema and legacy token protection with the appropriate database migration command before deployment. Git history mentions Vercel, but the repository contains no GitHub Actions deployment workflow. Production hosting and backup schedules could not be verified.
