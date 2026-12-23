# Project Learnings

> Last updated: 2026-12-21. These lessons come from fixes and migrations in the repository. Each rule describes the resulting code.

## A Google login and an authorized mailbox are separate states

On June 18, `c13ae35` passed a Google access token from Clerk into the API layer. Later that day, `b6f01b1` changed the context, routers and agent to work through Corsair tenants. The following day's Better Auth migration (`72b2373`) changed sign-in again.

The integration now has its own consent screen and callback. The practical rule for debugging is to check the app session first, then the connection for the affected plugin. A successful login only answers the first question.

---

## Disconnecting a plugin needs a database cleanup rule

The baseline migration left account references in events and entities with no delete action. A referenced account could not be removed while those children remained. Commit `2026047` added plugin disconnection and replaced both constraints.

The router now selects the tenant and plugin before deleting the account. PostgreSQL handles the dependent rows. The boundary matters because deleting an auth user follows a separate set of foreign keys.

---

## A build can fail before a request reaches the server

Commit `b36e2a7` records a Vercel build crash traced to console logging in the Corsair module. The fix removed the log calls. The current module initializes the client without those diagnostics.

The build command also skips environment validation (`dab616f`). A completed build therefore leaves runtime configuration to be checked separately. The [setup guide](documentation.md#running-locally) covers the sign-in and connection checks.

---

## Cookie access changed in both payment routes

Commit `2b5590a` corrected the demo check in both order creation and payment verification. Both handlers had read the cookie store synchronously. Each now awaits the store before reading the demo flag. The same change was needed on both sides of checkout.
