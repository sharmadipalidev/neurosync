# Neurosync AI Workspace

> Last updated: 2026-12-23. A guide to connecting Google accounts, working with mail and meetings, and running the app locally.

---

## What is Neurosync?

Neurosync puts Gmail and Google Calendar in one dashboard. You can check a message, look for an opening on your calendar and schedule a meeting without switching tabs. The assistant can also act on requests you type or dictate.

## Core Features

### Sign in and connect accounts

Sign in with Google, then open `/onboarding` or the connection dialog in `/gmail`. Authorize Gmail and Calendar separately. If you can sign in but cannot see mail, check the Gmail connection in settings.

### Read and organize mail

Search your mailbox, switch inbox categories, read a message, star it or archive it. Open drafts, sent mail, spam or trash from the sidebar. Compose and send a new message from the workspace. Refresh the inbox to request current provider data when cached labels look stale.

### Manage meetings

Use month, week or day views to inspect the primary calendar. Create an event with a title and time range, then edit or delete it as needed. Check for connection errors before treating an empty calendar as free time.

### Work with the assistant

Try “Find my recent emails about the design review” followed by “List my calendar events for tomorrow.” Speech recognition provides voice input in supported browsers. The assistant can send mail, archive messages and create events on the connected account. Enable AI data processing after reading the disclosure. Chat sessions are stored in your PostgreSQL workspace, and you can revoke consent or delete a conversation.

### Review activity and settings

The overview shows mail activity and category counts. Settings let you disconnect integrations and check the current plan. Switch between light and dark themes. The demo includes sample messages.

### Explore plans

Pricing presents Starter, Pro and Enterprise. The Pro flow opens Razorpay checkout. After successful verification of an order owned by the signed-in user, the app changes the billing entitlement. Administrative permissions are separate. The database has no subscription renewal or expiry record.

## Architecture Overview

Next.js serves the pages and API. Dashboard queries call tRPC procedures. Corsair connects those procedures and the assistant to Google services. See [architecture](architecture.md) for a request walkthrough and [system design](system-design.md) for runtime dependencies.

## Database Design

PostgreSQL stores identity, sessions, integration data, tasks, conversations, usage counters and administrative audit records. An inbox read can find a connected account and fetch cached messages by label. Disconnecting a plugin removes that account and its dependent records. See the [schema and table inventory](database-design.md).

## Security

- Better Auth handles Google sign-in. Corsair requests separate consent to operate on mail and events.
- Protected procedures verify the authenticated identity and select its tenant. Demo mode uses sample data without server authorization.
- Zod checks procedure inputs. The integration callback verifies OAuth state bound to the signing user and session.
- Admin queries require the access role and return only profile metadata, connection indicators, session activity and feature counts. They cannot read private mail, calendar events, credentials, tasks or conversations.
- New workspace data is stored in PostgreSQL. Legacy shared browser chat and task records are removed on startup. The privacy notice is available at `/privacy`.

## Running Locally

Use the [host tool versions](tech-stack.md#tooling--testing), Docker and a Google OAuth web client. From the repository root in Git Bash, run the following on first setup with no existing `.env`.

```bash
pnpm install
cp .env.example .env
```

Register `http://localhost:3000` as the local origin. Add both redirect URLs.

- `http://localhost:3000/api/auth/callback/google`
- `http://localhost:3000/api/corsair-callback`

Fill in the [required environment settings](system-design.md#environment-and-secrets). The example alone is incomplete. Match the database connection to the local Compose service. Configure OpenAI for the assistant and Razorpay test credentials for checkout.

```bash
docker compose up -d postgres
docker compose exec postgres pg_isready -U postgres -d google-demo
pnpm db:push
pnpm dev
```

Wait for PostgreSQL to accept connections before pushing the schema. Open [the local app](http://localhost:3000) and sign in. Open `/gmail` and connect each service. Server-side configuration is initialized automatically during connection. On later starts, run `docker compose up -d postgres` and `pnpm dev`.

## Read-only administration

After the intended administrator signs in, assign the role manually using SQL in the same database as the application.

```sql
UPDATE "user" SET access_role = 'admin' WHERE email = 'admin@example.com';
```

Refresh the workspace, then select Admin console or open `/admin`. Set access_role to user to revoke it. An active user has at least one unexpired session. Usage counts represent successful feature requests over 30 days. A connected indicator means credentials are stored, without a live provider health check.

Run `pnpm test:rbac` locally to verify access restrictions. Deploy only after applying the schema and encrypting legacy authentication tokens through `pnpm db:migrate` or the schema-push workflow.

## Known Issues

- Storage and AI quota figures are fixed examples in `gmail.getSystemQuota`.
- Production push webhook delivery is disabled until provider verification and tenant subscription routing are configured. Regular mailbox and calendar polling continues.
- Checkout uses a fixed Pro order and verifies ownership, but renewal and expiry are not implemented. Complete applicable Google OAuth verification and security assessment before a public launch.
- The root architecture guide describes earlier authentication and AI libraries. Use the [current stack](tech-stack.md) for development.
