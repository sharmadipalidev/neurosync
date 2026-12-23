# Tech Stack

> Last updated: 2026-12-21. Neurosync uses a single Next.js application. Package versions come from the root importer in `pnpm-lock.yaml`.

## Frontend

| Technology                         | Version | Role                                |
| ---------------------------------- | ------- | ----------------------------------- |
| Next.js                            | 15.5.19 | App Router pages and route handlers |
| React and React DOM                | 19.2.7  | Dashboard and landing page          |
| @tanstack/react-query              | 5.101.0 | Query cache and refetching          |
| @trpc/client and @trpc/react-query | 11.17.0 | Typed requests and React hooks      |
| Tailwind CSS                       | 4.3.0   | Utility styles via PostCSS          |
| next-themes                        | 0.4.6   | Theme selection                     |
| lucide-react                       | 1.18.0  | Icons                               |
| framer-motion                      | 12.40.0 | Transitions                         |
| @scalar/api-reference-react        | 0.9.47  | API reference at `/docs`            |

## Backend

| Technology                  | Version | Role                           |
| --------------------------- | ------- | ------------------------------ |
| @trpc/server                | 11.17.0 | Procedures and request context |
| superjson                   | 2.2.6   | Transport serialization        |
| zod                         | 4.4.3   | Input schemas                  |
| @t3-oss/env-nextjs          | 0.13.11 | Environment validation         |
| better-auth                 | 1.6.19  | Google sign-in and sessions    |
| corsair                     | 0.1.76  | Tenant-scoped integrations     |
| @corsair-dev/gmail          | 0.1.4   | Mail operations                |
| @corsair-dev/googlecalendar | 0.1.3   | Calendar operations            |
| @openai/agents              | 0.11.6  | Assistant and tool execution   |
| razorpay                    | 2.9.6   | Checkout orders                |

## Database

| Technology  | Version | Role                                     |
| ----------- | ------- | ---------------------------------------- |
| PostgreSQL  | 15      | Local Compose image                      |
| postgres    | 3.4.9   | Connection shared by Drizzle and Corsair |
| drizzle-orm | 0.41.0  | Schema and queries                       |
| drizzle-kit | 0.30.6  | Schema changes and Studio                |

See the [table inventory](database-design.md#collection-naming) for auth and integration storage.

## Infrastructure & External Services

| Service        | Platform               | Purpose                                    |
| -------------- | ---------------------- | ------------------------------------------ |
| Docker Compose | Local                  | PostgreSQL, optional app, Studio and ngrok |
| Google         | OAuth, Gmail, Calendar | Identity and delegated account access      |
| OpenAI         | Agents SDK             | Model responses and tool selection         |
| Razorpay       | Checkout               | Pro upgrade                                |

## Tooling & Testing

| Tool       | Version | Role                                                               |
| ---------- | ------- | ------------------------------------------------------------------ |
| Node.js    | 24.14.0 | Tested host version in README. Compose app and Studio use Node 20. |
| pnpm       | 11.6.0  | Pinned by `package.json`                                           |
| TypeScript | 5.9.3   | Strict checking, `@/*` maps to `src/*`                             |
| ESLint     | 9.39.4  | Next core web vitals and Drizzle rules                             |
| Prettier   | 3.8.4   | Formatting with prettier-plugin-tailwindcss 0.6.14                 |
| tsx        | 4.22.4  | Manual calendar check via `pnpm test-script`                       |

## Design System

`components.json` selects shadcn 4.11.0 with the base-nova style and neutral base. `src/styles/globals.css` defines brand green `#9fff00`, base `#EDEEF5`, Inter for body text and Outfit for display text.
