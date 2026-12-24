# Neurosync AI Workspace

> Your personal AI operator for Gmail, Google Calendar, and everyday workflows.

[![Website](https://img.shields.io/badge/Website-theneurosync.in-blue?style=flat-square)](https://theneurosync.in)
[![Next.js](https://img.shields.io/badge/Next.js-15-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?style=flat-square&logo=tailwind-css)](https://tailwindcss.com/)

Neurosync combines email management, calendar scheduling, and an AI assistant in a single workspace. It uses Better Auth for Google sign-in, Corsair to connect Gmail and Google Calendar, and the OpenAI Agents SDK to execute supported tasks on behalf of the connected user.

## Features

- **Gmail workspace** lets you read, search, compose, send, organize, and manage emails across inbox categories, starred messages, sent mail, drafts, spam, and trash.
- **Google Calendar** lets you view upcoming events, create and manage meetings, and switch between month, week, and day views.
- **AI Agent** can search and summarize emails, send messages, archive emails, list calendar events, and schedule meetings using natural language.
- **Dashboard and settings** let you view email activity, manage connected accounts, and switch between light and dark themes.
- **Google sign-in** uses Better Auth for user sessions and account management.
- For **billing**, Starter (Free), Pro (₹199/month), and Enterprise plans are presented in the UI, with Razorpay order creation and payment verification for the Pro upgrade flow.

## Getting started

### Prerequisites

- Node.js 24 (tested with Node.js 24.14.0)
- pnpm 11.6.0 (the version pinned in `package.json`)
- Docker Desktop or a running PostgreSQL database
- A Google Cloud project with a web application OAuth client
- An OpenAI API key for AI Agent functionality (optional for application startup)

### 1. Install dependencies

Run the following command from the repository root.

```bash
pnpm install
```

### 2. Configure Google OAuth

1. Open the [Google Cloud OAuth Clients page](https://console.cloud.google.com/auth/clients) and select or create a project.
2. Create an OAuth client of type **Web application**.
3. Add the following **Authorized JavaScript origin**.

   ```text
   http://localhost:3000
   ```

4. Add both **Authorized redirect URIs**.

   ```text
   http://localhost:3000/api/auth/callback/google
   http://localhost:3000/api/corsair-callback
   ```

   The first callback handles Google sign-in through Better Auth. The second handles Gmail and Calendar authorization through Corsair.

5. In the [Google Cloud API Library](https://console.cloud.google.com/apis/library), enable the **Gmail API** and **Google Calendar API**.
6. Configure the OAuth consent screen. For an external application in testing mode, add the Gmail accounts you will use under **Google Auth Platform → Audience → Test users**.
7. Copy the OAuth client ID and client secret into your local environment file.

Gmail integrations request Gmail modify, labels, send, and compose permissions; Calendar requests calendar access. Refer to the [Google OAuth documentation](https://developers.google.com/identity/protocols/oauth2/web-server) when configuring authorization.

### 3. Configure environment variables

Create a file named `.env` in the project root, beside `package.json`. For a fresh checkout, copy the template using the following command.

```bash
cp .env.example .env
```

In PowerShell, use `Copy-Item .env.example .env` instead. Add the full set of settings below, replacing the placeholders with your own values.

```env
# PostgreSQL (matches the default local Docker Compose service)
DATABASE_URL="postgresql://postgres:password@localhost:5432/google-demo"

# Better Auth and Google OAuth
BETTER_AUTH_SECRET="your-generated-secret"
GOOGLE_CLIENT_ID="your-google-oauth-client-id"
GOOGLE_CLIENT_SECRET="your-google-oauth-client-secret"
NEXT_PUBLIC_APP_URL="http://localhost:3000"

# Corsair
CORSAIR_KEK="your-generated-base64-encryption-key"
APP_URL="http://localhost:3000"

# AI Agent (optional until you use the assistant)
OPENAI_API_KEY=""

# Razorpay payments (optional for local development)
RAZORPAY_KEY_ID=""
RAZORPAY_KEY_SECRET=""
```

Generate a random 32-byte Base64 secret by running the following command **twice**. Use one output for `BETTER_AUTH_SECRET` and the other for `CORSAIR_KEK`.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Keep the same Corsair encryption key when reusing a database, since it is needed to decrypt previously stored credentials.

- `APP_URL` supplies Corsair's callback base URL and defaults to `http://localhost:3000`. Keep it consistent with `NEXT_PUBLIC_APP_URL`.
- If you customize the Docker PostgreSQL password, set `DB_PASSWORD` and update `DATABASE_URL` to match the initialized database.
- Set `OPENAI_API_KEY` to your own API key to activate the AI Agent. Use Razorpay test credentials when developing payment functionality.

The application validates required environment variables in `src/env.js`. Keep `.env` private and never commit real API keys, client secrets, or encryption keys.

### 4. Start PostgreSQL and initialize the database

Open Docker Desktop and wait for its engine to start. Run the following command from the project root.

```bash
docker compose up -d postgres
```

Wait until PostgreSQL is accepting connections, then apply the schema.

```bash
docker compose exec postgres pg_isready -U postgres -d google-demo
pnpm db:push
```

Use `pnpm db:push` for the initial local setup and when the development schema changes. If you already have PostgreSQL running elsewhere, configure `DATABASE_URL` for that database and apply the schema there.

### 5. Run the development server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). Sign in with your Google account.

### 6. Connect Gmail and Google Calendar

Better Auth sign-in and Corsair integration authorization are separate. Open [the workspace](http://localhost:3000/gmail) or [onboarding](http://localhost:3000/onboarding), then connect Gmail and Calendar individually. The authenticated connection route initializes the OAuth client configuration from server environment variables.

### 7. Enable read-only administration

Every new account has `user` access. Existing Pro accounts keep their billing entitlement. After the intended administrator signs in, run this SQL in PostgreSQL (replace the example email).

```sql
UPDATE "user" SET access_role = 'admin' WHERE email = 'admin@example.com';
```

Run the SQL against the database for the deployment you want to administer. For local Docker, open `docker exec -it google-demo-postgres psql -U postgres -d google-demo` first. Refresh the workspace and select **Admin console** in the sidebar or open `/admin`. Revoke administrative access by setting `access_role = 'user'`.

The admin dashboard lists registered accounts, active users (unexpired sessions), registration dates, access roles, stored connection indicators, and successful feature requests over the last 30 days. It has no private message, event, task, conversation, or credential viewer. Each administrative request records an audit event.

### Updating an existing database

Use `pnpm db:migrate` for databases managed by Drizzle migrations, or `pnpm db:push` for databases initialized through the local schema-push workflow. Both commands also encrypt legacy Better Auth credentials with the current authentication secret. Preserve the existing `BETTER_AUTH_SECRET` and `CORSAIR_KEK`. Apply schema and credential protection before deploying the updated app.

The tenant-integrity migration adds unique integration names and one account per tenant/integration. Resolve any pre-existing duplicates before running it. The migration does not delete duplicate data automatically.

Assistant conversations and tasks now live in PostgreSQL. Legacy browser-only history and task keys are removed on app startup because they cannot be assigned to verified owners. New data is isolated by account.

Run `pnpm test:rbac` against an initialized local database to exercise signed sessions, role restrictions, cross-user isolation, read-only admin projections, OAuth state binding, and audit records.

### Running the project after initial setup

Start Docker Desktop, then run the following commands.

```bash
docker compose up -d postgres
pnpm dev
```

Keep PostgreSQL running while using the app. You only need to configure credentials and initialize the database when setting up a new environment.

## Development commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start Next.js with Turbopack on port 3000 |
| `pnpm typecheck` | Check TypeScript without emitting files |
| `pnpm db:push` | Apply the Drizzle schema to the configured development database |
| `pnpm db:generate` | Generate SQL migrations after schema changes |
| `pnpm db:migrate` | Apply generated migrations |
| `pnpm db:studio` | Browse the database with Drizzle Studio |
| `pnpm format:check` | Check source formatting |
| `pnpm exec next build` | Create a production build with a configured environment |
| `pnpm start` | Serve a completed production build |
| `docker compose stop postgres` | Stop the local database while retaining its data |

The optional `pnpm dev:all` helper uses `start-database.sh`, Drizzle Studio, and an ngrok tunnel. It requires Bash (WSL on Windows), a working Docker/Podman installation, and configured ngrok credentials. Use this as an alternative to the manual Docker database startup above; ngrok is not necessary for local Google sign-in.

## Application architecture

```mermaid
flowchart LR
    U[Next.js workspace] --> A[Better Auth]
    U --> T[tRPC API]
    A --> DB[(PostgreSQL)]
    T --> DB
    T --> Agent[OpenAI Agents SDK]
    T --> C[Corsair]
    Agent --> C
    C --> G[Gmail and Google Calendar]
    C --> DB
    U --> P[Payment API]
    P --> R[Razorpay]
```

1. For **authentication**, Better Auth creates user sessions using Google OAuth. Authentication uses its own callback and PostgreSQL tables.
2. For **account connections**, Corsair creates user tenants and initiates Google authorization through `/api/connect`. The `/api/corsair-callback` route completes Gmail or Calendar connections.
3. For **workspace requests**, the browser communicates with tRPC routers for Gmail, Calendar, the assistant, and billing. Corsair provides Google API access and stores integration/account configuration in PostgreSQL.
4. For **AI execution**, the assistant sends a prompt to `assistant.runPrompt`. After accepting AI data processing, the OpenAI agent selects Gmail and Calendar tools and invokes them through the user's Corsair tenant.
5. For **payments**, the order and verification routes call Razorpay and update the user's plan representation. Checkout verifies ownership of the server-created order and updates the separate billing entitlement.

### Database model

```mermaid
erDiagram
    user ||--o{ session : has
    user ||--o{ account : links
    user ||--o{ corsair_accounts : "logical tenant association"
    corsair_integrations ||--o{ corsair_accounts : contains
    corsair_accounts ||--o{ corsair_entities : owns
    corsair_accounts ||--o{ corsair_events : records

    user {
        text id PK
        text email
        text name
        text image
        user_role role "legacy billing"
        user_role access_role "authorization"
    }
    corsair_accounts {
        text id PK
        text tenant_id
        text integration_id FK
        jsonb config
        text dek
    }
```

Better Auth stores users, OAuth accounts, sessions, and verification records. Corsair stores integration configurations, tenant accounts, entities, and events. See [the Drizzle schema](src/server/db/schema.ts) for the complete table definitions.

## Project structure

```text
neurosync/
├── .env.example                  # Local environment template
├── docker-compose.yml            # PostgreSQL and optional services
├── drizzle.config.ts             # Drizzle configuration
├── drizzle/                      # Database migrations
├── package.json                  # Dependencies and scripts
├── public/                       # Public assets and API schema
└── src/
    ├── app/
    │   ├── api/
    │   │   ├── auth/             # Better Auth handler
    │   │   ├── connect/          # Start integration OAuth
    │   │   ├── corsair-callback/ # Finish integration OAuth
    │   │   ├── debug-set/        # Retired legacy setup endpoint
    │   │   ├── create-order/     # Razorpay order creation
    │   │   ├── verify-payment/   # Payment signature verification
    │   │   ├── trpc/             # tRPC HTTP handler
    │   │   └── webhooks/         # Integration webhook handler
    │   ├── gmail/                # Workspace dashboard and styles
    │   ├── onboarding/           # Connect Google accounts
    │   ├── docs/                 # API reference
    │   └── _components/          # Gmail dashboard, AI assistant, charts
    ├── components/               # Landing page and shared UI
    ├── lib/                      # Better Auth and client utilities
    ├── server/
    │   ├── api/routers/          # Gmail, Calendar, Assistant, Billing APIs
    │   ├── db/                   # Drizzle database client and schema
    │   ├── agent.ts              # OpenAI Agent and registered tools
    │   └── corsair.ts            # Gmail and Calendar plugin configuration
    ├── styles/                   # Global styles
    ├── trpc/                     # tRPC and TanStack Query setup
    └── env.js                    # Environment variable validation
```

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15, React 19, TypeScript |
| UI | Tailwind CSS v4, shadcn/ui, Framer Motion, Lucide icons |
| Authentication | Better Auth and Google OAuth |
| Database | PostgreSQL 15 (local Docker), Drizzle ORM |
| API | tRPC, TanStack Query, Zod |
| AI | OpenAI Agents SDK (`@openai/agents`) |
| Integrations | Corsair, Gmail and Google Calendar plugins |
| Payments | Razorpay |

## Troubleshooting

| Error or symptom | Solution |
| --- | --- |
| `istall` is not recognized | Use `pnpm install` or `pnpm i`. |
| Invalid environment variables / received undefined | Create the root `.env` file and provide all required values. |
| `ECONNREFUSED` or sign-in API returns 500 | Start Docker Desktop and `docker compose up -d postgres`. Check the database URL and apply the schema with `pnpm db:push`. |
| `redirect_uri_mismatch` (Google Error 400) | Register both exact callback URLs under the OAuth client's authorized redirect URIs. Match the protocol, host, port, and path. |
| `client_id not configured for 'gmail'` or `'googlecalendar'` | Check the Google OAuth environment settings and retry the authenticated connection flow. |
| Google access denied while connecting a service | Check whether the Gmail and Calendar APIs are enabled, the consent screen is configured, and the account is an authorized test user. |
| AI Agent reports missing `OPENAI_API_KEY` | Add your OpenAI API key to the root `.env` and restart `pnpm dev`. |
| Payment gateway not configured | Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` to your Razorpay Test Mode credentials. Restart the development server. |
| App works but port 3000 is busy after restarting | Stop the previous development process or use a different port and update both app URLs and the Google OAuth redirects accordingly. |

## Production considerations

For public deployment, use HTTPS application URLs, a managed database with appropriate access controls, and production-specific OAuth credentials and redirect URLs. Apply the current database migrations, configure backups and encryption at rest, and complete any required Google OAuth scope verification and security assessment before using production Google data. The application does not accept external webhook delivery until provider verification and tenant subscription routing are configured.

See the source files above for the current implementation and [Contributing](CONTRIBUTING.md) for contribution guidelines.
