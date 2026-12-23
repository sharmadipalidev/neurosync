# Decisions

> Last updated: 2026-12-21. This log traces choices that affect how Neurosync works. See [architecture](architecture.md) for current behavior.

## Adding an entry

Append the next number with a title, date, source commit and status. Record context, decision, rejected options and consequences. Keep prior entries intact. Mark a replaced choice as superseded and link its successor.

Backfilled from local history and code on 2026-12-21. The survey covered 116 commits from 2026-06-12 through 2026-12-21. Repeated UI revisions and fixes are grouped with the relevant choice. Where no rationale was recorded, the context describes only the observed change.

---

## D-001: Use tRPC in the Next.js app

**Date:** 2026-06-12 (`ab7364e`) | **Status:** Accepted

**Context.** The initial app needed a server interface. Reason not recorded.

**Decision.** Register procedures with a shared context and React client.

**Rejected.** Not recorded.

**Consequences.** The dashboard consumes router types from the server.

---

## D-002: Persist Corsair data in PostgreSQL

**Date:** 2026-06-12 (`7946aa6`) | **Status:** Accepted

**Context.** Integrations need account and event storage. Reason not recorded.

**Decision.** Use Drizzle to define integration, account, entity and event tables.

**Rejected.** Not recorded.

**Consequences.** Plugin data and application identities now share a database.

**Update, 2026-06-18.** (`b7d8f96`) The current migration history starts with a refreshed Corsair baseline.

---

## D-003: Run Gmail and webhook processing inside Next.js

**Date:** 2026-06-13 (`19797b2`) | **Status:** Accepted

**Context.** The initial Gmail tester needed a webhook receiver. Reason not recorded.

**Decision.** Route webhook traffic through Corsair and expose Gmail procedures.

**Rejected.** Not recorded.

**Consequences.** The handler processes requests inline with a fixed development tenant.

**Update, 2026-06-13.** (`9a6b947`) The earlier webhook handler used a path under tRPC before the dedicated endpoint.

---

## D-004: Provide a Compose development stack

**Date:** 2026-06-13 (`19797b2`) | **Status:** Accepted

**Context.** The webhook tester includes local infrastructure. Reason not recorded.

**Decision.** Run the database, app, Studio and an optional tunnel from Compose.

**Rejected.** Not recorded.

**Consequences.** A full stack startup includes an externally reachable tunnel when configured.

---

## D-005: Put Calendar beside Gmail

**Date:** 2026-06-14 (`0fa331e`) | **Status:** Accepted

**Context.** Scheduling joined the mail workspace. Reason not recorded.

**Decision.** Register a calendar router in the same API.

**Rejected.** Not recorded.

**Consequences.** Calendar operations target the primary calendar.

**Update, 2026-06-15.** (`a2ec147`) The dashboard added event management.

---

## D-006: Give the assistant Google tools

**Date:** 2026-06-16 (`59a3dff`) | **Status:** Accepted

**Context.** The dashboard gained natural language actions. Reason not recorded.

**Decision.** Run an OpenAI agent from a server mutation.

**Rejected.** Not recorded.

**Consequences.** A prompt can perform writes through the connected account.

**Update, 2026-06-16.** (`508524e`) The tool implementation expanded scheduling and communication support.

---

## D-007: Adopt shadcn conventions

**Date:** 2026-06-17 (`989bc92`) | **Status:** Accepted

**Context.** Reusable UI and theming entered the project. Reason not recorded.

**Decision.** Use a shared component directory and theme tokens.

**Rejected.** Not recorded.

**Consequences.** Landing and dashboard components can use the same global styles.

---

## D-008: Separate build success from lint and typing

**Date:** 2026-06-17 (`196258f`) | **Status:** Accepted

**Context.** The Next configuration changed during assistant work. Reason not recorded.

**Decision.** Ignore ESLint and TypeScript failures during builds.

**Rejected.** Not recorded.

**Consequences.** A successful build leaves the separate check command necessary for detecting these errors.

---

## D-009: Use Clerk for identity

**Date:** 2026-06-17 (`8e2b7c4`) | **Status:** Superseded by D-015

**Context.** The layout gained sign-in and theme providers. Reason not recorded.

**Decision.** Wrap the app in Clerk authentication.

**Rejected.** Not recorded.

**Consequences.** The later migration replaced provider and session wiring.

---

## D-010: Capture spoken prompts in the browser

**Date:** 2026-06-17 (`03c463f`) | **Status:** Accepted

**Context.** The assistant panel gained voice input. Reason not recorded.

**Decision.** Use browser speech recognition to prepare text for submission.

**Rejected.** Not recorded.

**Consequences.** Voice input depends on browser support.

---

## D-011: Skip environment validation during builds

**Date:** 2026-06-18 (`dab616f`) | **Status:** Accepted

**Context.** The build script changed for Vercel. Reason not recorded.

**Decision.** Set the validation skip flag in the build command.

**Rejected.** Not recorded.

**Consequences.** Missing runtime settings can survive a build.

---

## D-012: Pass Google access tokens to API helpers

**Date:** 2026-06-18 (`c13ae35`) | **Status:** Superseded by D-013

**Context.** The server added a direct Google client. Reason not recorded.

**Decision.** Obtain the provider token through Clerk middleware for direct calls.

**Rejected.** Not recorded.

**Consequences.** The helper module remains, while current routers take a tenant client.

---

## D-013: Scope Google connections to a Corsair tenant

**Date:** 2026-06-18 (`b6f01b1`) | **Status:** Accepted

**Context.** The middleware comments call for isolated Google credentials per user.

**Decision.** Use the identity ID as tenant ID and request separate plugin authorization.

**Rejected.** Not recorded.

**Consequences.** A signed-in account may still need Google consent.

**Update, 2026-06-18.** (`2e16725`) Connection and callback routes implement the consent flow. Further changes in d01a688 and 0a2ba4b covered connection and onboarding.

---

## D-014: Render an API reference with Scalar

**Date:** 2026-06-19 (`f6cf071`) | **Status:** Accepted

**Context.** The site gained a developer reference. Reason not recorded.

**Decision.** Read a static OpenAPI document from the public directory.

**Rejected.** Not recorded.

**Consequences.** Changes to procedures require checking the published specification separately.

---

## D-015: Move authentication to Better Auth

**Date:** 2026-06-19 (`72b2373`) | **Status:** Accepted

**Context.** The project changed identity providers during onboarding work. Reason not recorded.

**Decision.** Use Google sign-in with Better Auth and the Drizzle adapter.

**Rejected.** Not recorded.

**Consequences.** Sessions, linked identities and verification data now use local tables.

---

## D-016: Allow the vue-demi build script

**Date:** 2026-06-19 (`65661ff`) | **Status:** Accepted

**Context.** The preceding Vercel fix explicitly targeted dependency builds.

**Decision.** Approve vue-demi in the pnpm workspace policy.

**Rejected.** Not recorded.

**Consequences.** The workspace records the exception in version control.

**Update, 2026-06-19.** (`2da8946`) The initial approval change preceded the workspace edit.

---

## D-017: Cascade deletion for disconnected accounts

**Date:** 2026-06-21 (`2026047`) | **Status:** Accepted

**Context.** The Gmail router gained plugin disconnection. Reason not recorded.

**Decision.** Delete matching tenant accounts and cascade to entities and events.

**Rejected.** Not recorded.

**Consequences.** Reconnecting cannot recover deleted cache rows from those tables.

---

## D-018: Provide a credential setup endpoint

**Date:** 2026-06-21 (`2026047`) | **Status:** Accepted

**Context.** The integration setup path needs both plugins configured. Reason not recorded.

**Decision.** Write Google client settings through a GET route.

**Rejected.** Not recorded.

**Consequences.** The route can change integration settings without a session check.

**Update, 2026-12-23.** Superseded by D-027.

---

## D-019: Allow a fallback tenant during connection

**Date:** 2026-06-21 (`2026047`) | **Status:** Accepted

**Context.** The connection handler removed its mandatory session check. Reason not recorded.

**Decision.** Use a shared test identity when the session is absent.

**Rejected.** Not recorded.

**Consequences.** An unauthenticated connection can start under a shared tenant.

---

## D-020: Keep chat sessions in browser storage

**Date:** 2026-06-21 (`0dcc013`) | **Status:** Accepted

**Context.** The panel gained conversation history. Reason not recorded.

**Decision.** Persist sessions locally and include prior messages in assistant requests.

**Rejected.** Not recorded.

**Consequences.** History is tied to the browser and uses a common storage key.

**Update, 2026-12-23.** Superseded by D-027.

---

## D-021: Calculate activity from daily mail searches

**Date:** 2026-06-21 (`c98b3b0`) | **Status:** Accepted

**Context.** The overview gained an activity chart. Reason not recorded.

**Decision.** Issue parallel date-bounded Gmail queries.

**Rejected.** Not recorded.

**Consequences.** A failed daily query contributes zero to the chart.

---

## D-022: Read mailbox pages from cached entities

**Date:** 2026-06-23 (`b458171`) | **Status:** Accepted

**Context.** The message router added a database cursor. Reason not recorded.

**Decision.** Use label filters and offsets for supported mailbox queries and fall back to Gmail.

**Rejected.** Not recorded.

**Consequences.** A live page token and a database offset are separate pagination mechanisms.

---

## D-023: Use Razorpay for checkout

**Date:** 2026-06-25 (`799bb14`) | **Status:** Accepted

**Context.** The pricing UI gained a Pro payment flow. Reason not recorded.

**Decision.** Create orders and verify payment signatures on the server.

**Rejected.** Not recorded.

**Consequences.** Checkout requires gateway configuration.

---

## D-024: Represent Pro with the admin role

**Date:** 2026-06-25 (`799bb14`) | **Status:** Accepted

**Context.** The payment handler labels this mapping as a demonstration.

**Decision.** Update the signed-in user's database role after verification.

**Rejected.** Not recorded.

**Consequences.** Billing reads that same role to display the plan.

**Update, 2026-06-25.** (`4feb05c`) The billing router exposes the role-based plan.

**Update, 2026-12-23.** Superseded by D-027.

---

## D-025: Resolve a shared demo identity

**Date:** 2026-06-25 (`090b943`) | **Status:** Accepted

**Context.** The dashboard supports a demo without normal sign-in. Reason not recorded.

**Decision.** Look up or create a common demo user in tRPC context.

**Rejected.** Not recorded.

**Consequences.** Demo requests can reach protected procedures with a shared identity.

**Update, 2026-12-23.** Superseded by D-027.

---

## D-026: Extend checkout to demo mode

**Date:** 2026-06-25 (`cc10846`) | **Status:** Accepted

**Context.** The payment routes added demo checks. Reason not recorded.

**Decision.** Accept the demo cookie alongside normal sessions.

**Rejected.** Not recorded.

**Consequences.** Successful verification only changes a role when a session user exists.

**Update, 2026-12-21.** (`2b5590a`) Both handlers now await the cookie store before reading demo state.

**Update, 2026-12-23.** Superseded by D-027.

---

## D-027: Separate administrative access from private workspace data

**Date:** 2026-12-23 | **Status:** Implemented in working tree

**Context.** The multi-user authorization requirements prohibit admin access to private Google records and credentials. Billing and demo fallbacks previously reused access-role concepts.

**Decision.** Use a separate access_role column, server-verified session identity, owner-scoped records and Corsair tenants, and a metadata-only admin dashboard with audit logs. Store conversations and tasks in PostgreSQL.

**Rejected.** A cross-tenant Google content viewer and attributing legacy shared browser history to an arbitrary account.

**Consequences.** New users default to ordinary access. Administration requires a manual PostgreSQL grant. Paying for Pro cannot change the access role. Demo cannot reach user-owned data.