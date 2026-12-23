# Database Design

> Last updated: 2026-12-23. PostgreSQL via Drizzle. Text primary keys identify records, and foreign keys link each family of tables. See [versions](tech-stack.md#database).

---

## Collection Naming

`drizzle.config.ts` points to `src/server/db/schema.ts`. These are the SQL tables.

| Drizzle export      | Table                |
| ------------------- | -------------------- |
| corsairIntegrations | corsair_integrations |
| corsairAccounts     | corsair_accounts     |
| corsairEntities     | corsair_entities     |
| corsairEvents       | corsair_events       |
| user                | user                 |
| session             | session              |
| account             | account              |
| verification        | verification         |
| workspaceTask | workspace_task |
| assistantConversation | assistant_conversation |
| appUsage | app_usage |
| adminAudit | admin_audit |
| billingOrder | billing_order |

## Entity Relationship Overview

```mermaid
erDiagram
    user ||--o{ session : owns
    user ||--o{ account : links
    user ||--o{ workspace_task : owns
    user ||--o{ assistant_conversation : owns
    user ||--o{ app_usage : records
    user ||--o{ billing_order : owns
    verification {
        text id PK
    }
    corsair_integrations ||--o{ corsair_accounts : defines
    corsair_accounts ||--o{ corsair_entities : caches
    corsair_accounts ||--o{ corsair_events : records
```

The application passes the authenticated user ID as the Corsair tenant ID. Unique indexes enforce one integration per name and one account per tenant/integration. The application verifies tenant ownership. Audit records retain actor IDs independently of user deletion.

---

## 1. corsair_integrations

Stores the plugin definition used when locating accounts or disconnecting a plugin.

| Field      | Type                     | Required | Default | Notes       |
| ---------- | ------------------------ | -------- | ------- | ----------- |
| id         | text                     | Yes      | None    | Primary key |
| created_at | timestamp with time zone | Yes      | now()   | -           |
| updated_at | timestamp with time zone | Yes      | now()   | -           |
| name       | text                     | Yes      | None    | -           |
| config     | jsonb                    | Yes      | {}      | -           |
| dek        | text                     | No       | None    | -           |

**Indexes**

| Index | Type        | Rationale                                |
| ----- | ----------- | ---------------------------------------- |
| id    | Primary key | Identifies one corsair_integrations row. |

**Design decisions**

Plugin names are unique.

---

## 2. corsair_accounts

Links a tenant to an integration. The Gmail router resolves this row before reading cached mail.

| Field          | Type                     | Required | Default | Notes                                           |
| -------------- | ------------------------ | -------- | ------- | ----------------------------------------------- |
| id             | text                     | Yes      | None    | Primary key                                     |
| created_at     | timestamp with time zone | Yes      | now()   | -                                               |
| updated_at     | timestamp with time zone | Yes      | now()   | -                                               |
| tenant_id      | text                     | Yes      | None    | Application tenant key                          |
| integration_id | text                     | Yes      | None    | FK to corsair_integrations.id, delete no action |
| config         | jsonb                    | Yes      | {}      | -                                               |
| dek            | text                     | No       | None    | -                                               |

**Indexes**

| Index | Type        | Rationale                            |
| ----- | ----------- | ------------------------------------ |
| id    | Primary key | Identifies one corsair_accounts row. |

**Design decisions**

The tenant ID is text. Deleting an auth user does not remove this row.

---

## 3. corsair_entities

Stores provider records. The Gmail router reads and updates message bodies and labels here.

| Field       | Type                     | Required | Default | Notes                                     |
| ----------- | ------------------------ | -------- | ------- | ----------------------------------------- |
| id          | text                     | Yes      | None    | Primary key                               |
| created_at  | timestamp with time zone | Yes      | now()   | -                                         |
| updated_at  | timestamp with time zone | Yes      | now()   | -                                         |
| account_id  | text                     | Yes      | None    | FK to corsair_accounts.id, delete cascade |
| entity_id   | text                     | Yes      | None    | -                                         |
| entity_type | text                     | Yes      | None    | -                                         |
| version     | text                     | Yes      | None    | -                                         |
| data        | jsonb                    | Yes      | {}      | -                                         |

**Indexes**

| Index | Type        | Rationale                            |
| ----- | ----------- | ------------------------------------ |
| id    | Primary key | Identifies one corsair_entities row. |

**Design decisions**

Message cache IDs combine the provider message and account IDs. Label changes update JSONB.

---

## 4. corsair_events

Holds integration event payloads and their optional status. It has no foreign key to a calendar event.

| Field      | Type                     | Required | Default | Notes                                     |
| ---------- | ------------------------ | -------- | ------- | ----------------------------------------- |
| id         | text                     | Yes      | None    | Primary key                               |
| created_at | timestamp with time zone | Yes      | now()   | -                                         |
| updated_at | timestamp with time zone | Yes      | now()   | -                                         |
| account_id | text                     | Yes      | None    | FK to corsair_accounts.id, delete cascade |
| event_type | text                     | Yes      | None    | -                                         |
| payload    | jsonb                    | Yes      | {}      | -                                         |
| status     | text                     | No       | None    | -                                         |

**Indexes**

| Index | Type        | Rationale                          |
| ----- | ----------- | ---------------------------------- |
| id    | Primary key | Identifies one corsair_events row. |

**Design decisions**

Status is free text. The schema defines no status enum.

---

## 5. user

Stores the identity used by Better Auth. Server authorization reads access_role by user ID.

| Field          | Type      | Required | Default | Notes       |
| -------------- | --------- | -------- | ------- | ----------- |
| id             | text      | Yes      | None    | Primary key |
| name           | text      | Yes      | None    | -           |
| email          | text      | Yes      | None    | Unique      |
| email_verified | boolean   | Yes      | None    | -           |
| image          | text      | No       | None    | -           |
| role           | user_role | Yes      | user    | Legacy billing entitlement |
| access_role | user_role | Yes | user | Authorization role |
| ai_consent_at | timestamp with time zone | No | None | User consent for AI processing |
| created_at     | timestamp | Yes      | None    | -           |
| updated_at     | timestamp | Yes      | None    | -           |

**Indexes**

| Index             | Type        | Rationale                        |
| ----------------- | ----------- | -------------------------------- |
| id                | Primary key | Identifies one user row.         |
| user_email_unique | Unique      | Prevents duplicate email values. |

**Design decisions**

The user_role enum allows user and admin. The existing role column retains its legacy billing meaning. Only access_role grants administrator access, and it defaults to user. Set it manually through PostgreSQL.

---

## 6. session

Represents an authenticated session with a unique token and expiry.

| Field      | Type      | Required | Default | Notes                         |
| ---------- | --------- | -------- | ------- | ----------------------------- |
| id         | text      | Yes      | None    | Primary key                   |
| expires_at | timestamp | Yes      | None    | -                             |
| token      | text      | Yes      | None    | Unique                        |
| created_at | timestamp | Yes      | None    | -                             |
| updated_at | timestamp | Yes      | None    | -                             |
| ip_address | text      | No       | None    | -                             |
| user_agent | text      | No       | None    | -                             |
| user_id    | text      | Yes      | None    | FK to user.id, delete cascade |

**Indexes**

| Index                | Type        | Rationale                        |
| -------------------- | ----------- | -------------------------------- |
| id                   | Primary key | Identifies one session row.      |
| session_token_unique | Unique      | Prevents duplicate token values. |

**Design decisions**

The token is unique across users.

---

## 7. account

Stores provider credentials for Better Auth. Newly stored access and refresh tokens are encrypted by Better Auth; ID tokens are not retained on new account writes. The deployment migration command encrypts legacy authentication tokens. Corsair Google service credentials have separate encrypted account fields.

| Field                    | Type      | Required | Default | Notes                         |
| ------------------------ | --------- | -------- | ------- | ----------------------------- |
| id                       | text      | Yes      | None    | Primary key                   |
| account_id               | text      | Yes      | None    | -                             |
| provider_id              | text      | Yes      | None    | -                             |
| user_id                  | text      | Yes      | None    | FK to user.id, delete cascade |
| access_token             | text      | No       | None    | Sensitive                     |
| refresh_token            | text      | No       | None    | Sensitive                     |
| id_token                 | text      | No       | None    | Sensitive                     |
| access_token_expires_at  | timestamp | No       | None    | -                             |
| refresh_token_expires_at | timestamp | No       | None    | -                             |
| scope                    | text      | No       | None    | -                             |
| password                 | text      | No       | None    | Sensitive                     |
| created_at               | timestamp | Yes      | None    | -                             |
| updated_at               | timestamp | Yes      | None    | -                             |

**Indexes**

| Index | Type        | Rationale                   |
| ----- | ----------- | --------------------------- |
| id    | Primary key | Identifies one account row. |

**Design decisions**

The provider and account IDs have no composite uniqueness constraint.

---

## 8. verification

Holds verification values and expiry independently of the user table.

| Field      | Type      | Required | Default | Notes       |
| ---------- | --------- | -------- | ------- | ----------- |
| id         | text      | Yes      | None    | Primary key |
| identifier | text      | Yes      | None    | -           |
| value      | text      | Yes      | None    | Sensitive   |
| expires_at | timestamp | Yes      | None    | -           |
| created_at | timestamp | No       | None    | -           |
| updated_at | timestamp | No       | None    | -           |

**Indexes**

| Index | Type        | Rationale                        |
| ----- | ----------- | -------------------------------- |
| id    | Primary key | Identifies one verification row. |

**Design decisions**

The identifier can repeat. Expiry is mandatory.

## 9. workspace_task

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| user_id | text | Yes | None | Owner FK to user, cascade |
| id | text | Yes | None | Task ID generated server-side |
| title | text | Yes | None | User-entered task |
| status | task_status | Yes | Upcoming | In progress, Completed, Upcoming |
| created_at | timestamp with time zone | Yes | now() | Creation time |

Composite primary key (user_id, id) ensures ownership-scoped operations.

## 10. assistant_conversation

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| user_id | text | Yes | None | Owner FK to user, cascade |
| id | text | Yes | None | Conversation ID |
| title | text | Yes | None | First prompt excerpt |
| messages | jsonb | Yes | [] | User and assistant turns |
| updated_at | timestamp with time zone | Yes | now() | Last completed prompt |

Composite primary key (user_id, id). The server reads the owner's history and appends completed turns in an atomic owner-scoped update.

## 11. app_usage

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| user_id | text | Yes | None | Owner FK to user, cascade |
| day | date | Yes | None | UTC date |
| feature | text | Yes | None | Router category |
| count | integer | Yes | 0 | Successful request count |

Composite primary key (user_id, day, feature). A day index supports recent usage summaries. Input content and Google records are excluded.

## 12. admin_audit

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| id | text | Yes | None | Primary key |
| actor_id | text | Yes | None | Authenticated account identifier |
| action | text | Yes | None | Admin page or procedure |
| allowed | boolean | Yes | None | Role decision |
| created_at | timestamp with time zone | Yes | now() | Access time |

Indexed by actor and time. Audit writes occur before authorized metadata is returned.

## 13. billing_order

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| id | text | Yes | None | Razorpay order ID |
| user_id | text | Yes | None | Owner FK to user, cascade |
| verified_at | timestamp with time zone | No | None | Verification time |
| created_at | timestamp with time zone | Yes | now() | Order creation |

Verification updates the legacy billing entitlement only for the authenticated order owner.

## Constraints and Migrations

| Migration under `drizzle/`     | Change                                                                    |
| ------------------------------ | ------------------------------------------------------------------------- |
| 0000_lovely_the_liberteens.sql | Creates Corsair tables with no-action foreign keys.                       |
| 0001_amusing_nico_minoru.sql   | Adds Better Auth tables, role enum, unique constraints and user cascades. |
| 0002_parallel_rhodey.sql       | Replaces the entity and event account constraints with cascading deletes. |
| 0003_rbac_multi_tenancy.sql | Adds access roles, AI consent, owned tasks and conversations, usage, and audit records. |
| 0004_tenant_integrity.sql | Adds unique tenant mappings, session lookup index, and owned billing orders. |

## Cross-Cutting Concerns

### Soft Deletes vs Hard Deletes

`gmail.disconnectPlugin` resolves the integration by name and deletes matching accounts for the current tenant. There is no soft-delete column.

### Timestamps

Corsair timestamps default to insertion time. No trigger advances `updated_at`. The Gmail label update sets it explicitly. Auth timestamps lack time zones and SQL defaults. No ID auto-increments.

### Cascading Deletions

Deleting a user removes sessions, auth accounts, owned tasks, conversations, usage, and billing orders. Deleting a Corsair account removes entities and events. An integration with referencing accounts cannot be deleted first. Foreign key updates use no action.

### Query Access Patterns Summary

| Query                                    | Table                | Index                          |
| ---------------------------------------- | -------------------- | ------------------------------ |
| Demo identity by email                   | user                 | user_email_unique              |
| Plan lookup and upgrade by ID            | user                 | Primary key                    |
| Session by token                         | session              | session_token_unique           |
| Plugin by name                           | corsair_integrations | No name index                  |
| Tenant connections and disconnect        | corsair_accounts     | No tenant or integration index |
| Message by account, type and entity ID   | corsair_entities     | No matching composite index    |
| Mailbox by account, JSON labels and date | corsair_entities     | No matching JSON or date index |
