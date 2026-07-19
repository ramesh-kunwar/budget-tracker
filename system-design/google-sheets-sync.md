# Google Sheets Sync — System Design

> Mirror every user's transactions into a Google Sheet they own, for backup.

## 1. Goal & Scope

**Goal:** When a user connects their Google account, the app keeps a spreadsheet
in _their_ Google Drive in sync with their transactions. The sheet is a **backup
mirror** — the app's Postgres database is always the source of truth.

**In scope (v1):**

- Connect / disconnect a Google account (separate from app login).
- One-way sync: app → Google Sheet.
- `create`, `update`, `delete` and `restore` of a transaction are all reflected
  in the sheet.
- Resilient to Google API failures — a failed sync never breaks the write to
  our own database.

**Out of scope (v1):**

- Two-way sync (editing in the sheet flowing back to the app). Deliberately
  excluded — it needs conflict resolution and is a much larger build.
- Real-time (sub-second) freshness. Backup does not need to be instant.
- Syncing categories / settings. Transactions only for now.

## 2. Why one-way, and why a mirror

The app database is authoritative. The sheet only ever _follows_ it. This avoids
the hardest problem (who wins when both sides change) entirely, which is the
correct trade-off for a **backup** feature.

## 3. Auth model — a separate Google connection

The app already authenticates users with **email + password** (Better Auth).
Google Sheets sync is a _separate capability_ the user opts into — it is **not**
"log in with Google". Reasons:

- Existing users signed up with email/password; we cannot retroactively turn
  them into Google logins.
- Connecting is optional; most of the app must work without it.
- It keeps the OAuth scopes for _sync_ isolated from the identity of _login_.

So we run our **own** OAuth 2.0 Authorization Code flow against Google, store the
resulting tokens, and use them only to talk to the Sheets/Drive APIs.

### Scopes (minimal)

| Scope                                          | Why                                                                                                                            |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `https://www.googleapis.com/auth/drive.file`   | Create + write **only files our app created**. This is the narrow, easy-to-verify scope — we never see the user's other files. |
| `https://www.googleapis.com/auth/spreadsheets` | Read/write cell data of the sheet we created.                                                                                  |
| `openid email`                                 | Identify which Google account was connected (shown in settings).                                                               |

We request `access_type=offline` and `prompt=consent` so Google returns a
**refresh token** — required to sync in the background after the access token
expires (access tokens live ~1 hour).

## 4. Data model

A new table, `google_sync_connections`, one row per user:

| Column                    | Type                             | Notes                                                                                     |
| ------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------- |
| `user_id`                 | text PK → `user.id`              | cascade delete                                                                            |
| `google_account_email`    | text                             | shown in settings UI                                                                      |
| `access_token`            | text                             | short-lived (~1h)                                                                         |
| `refresh_token`           | text                             | long-lived; used to mint new access tokens                                                |
| `access_token_expires_at` | timestamptz                      | so we refresh proactively                                                                 |
| `spreadsheet_id`          | text nullable                    | the sheet we created in their Drive                                                       |
| `sheet_row_map`           | jsonb                            | `{ transactionId: rowNumber }` — maps a transaction to its row for surgical update/delete |
| `status`                  | enum(`active`,`error`,`revoked`) | health of the connection                                                                  |
| `last_synced_at`          | timestamptz nullable             | for the settings UI                                                                       |
| `last_error`              | text nullable                    | last failure message, for debugging                                                       |
| `created_at`              | timestamptz                      |                                                                                           |

> **Token storage note:** tokens are secrets. v1 stores them as-is in Postgres
> (DB access is already privileged). A hardening follow-up is to encrypt
> `access_token` / `refresh_token` at rest with a key from env — noted in §10.

### Row mapping strategy

Each transaction has a stable UUID. We keep column **A** of the sheet as the
transaction id (a hidden/annotated key column), and maintain
`sheet_row_map: { [transactionId]: rowNumber }` in the DB so that:

- **update** → look up the row, rewrite that row's cells.
- **delete** → look up the row, clear/remove it, and shift the map.

This is more robust than trusting row positions alone, and it lets a
**full re-dump** rebuild the map from scratch if it ever drifts (see §6).

## 5. Sync trigger — where it hooks in

The transaction **service** layer already funnels every mutation through four
functions: `createTransaction`, `updateTransaction`, `deleteTransaction`,
`restoreTransaction`. We hook sync there, _after_ the DB write commits.

```
POST /api/transactions
   └─ createTransaction()          ← DB write (source of truth)
        └─ enqueueSync(userId, {op:'create', txId})   ← fire-and-forget
```

**Fire-and-forget, non-blocking:** the sync call is `await`-ed only up to
enqueuing; the actual Google API call must never delay or fail the user's
request. If Google is down, the user still saves their transaction.

### v1 execution model

- **v1 (this build):** best-effort async dispatch right after the write, wrapped
  in try/catch so a sync failure is logged (`status='error'`, `last_error`) but
  never surfaced to the user's write path.
- **v2 (follow-up):** a durable outbox table + a cron/queue worker that retries
  failed syncs with backoff. Designed for but not built in v1. See §10.

Because the mirror can always be rebuilt by a full re-dump, a dropped individual
sync is self-healing on the next full resync — this is what makes best-effort
acceptable for v1.

## 6. Sync operations

| App event       | Sheet action                                                                                                                                |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Connect         | Create spreadsheet in user's Drive, write header row, **full dump** of existing transactions, build `sheet_row_map`, save `spreadsheet_id`. |
| Create tx       | Append a row; record `txId → rowNumber` in the map.                                                                                         |
| Update tx       | Look up row from map; rewrite that row.                                                                                                     |
| Delete tx       | Look up row; delete/clear it; drop from map.                                                                                                |
| Restore tx      | Re-append (treated like create).                                                                                                            |
| Manual "Resync" | **Full re-dump**: clear sheet, rewrite all rows, rebuild map. Self-heals any drift.                                                         |
| Disconnect      | Revoke token at Google, delete our connection row. Leave the sheet in their Drive (it's their backup).                                      |

**Full re-dump** is the safety net: it's O(n) writes but always produces a
consistent sheet + map, so any inconsistency is one button-press away from fixed.

## 7. Token lifecycle

1. On connect, store access + refresh tokens and expiry.
2. Before any Google API call, if `access_token_expires_at` is within a small
   skew (e.g. 60s) of now, use the refresh token to mint a fresh access token
   and persist it.
3. If Google returns `invalid_grant` (refresh token revoked by the user), mark
   `status='revoked'`, stop syncing, and prompt the user in settings to
   reconnect.

## 8. API surface (new routes)

| Route                                 | Method | Purpose                                                                                  |
| ------------------------------------- | ------ | ---------------------------------------------------------------------------------------- |
| `/api/integrations/google/connect`    | GET    | Redirect user to Google consent screen (builds the auth URL, sets a state cookie).       |
| `/api/integrations/google/callback`   | GET    | OAuth redirect target: exchange code → tokens, create sheet, full dump, save connection. |
| `/api/integrations/google/status`     | GET    | Connection state for the settings UI (connected? email? last synced?).                   |
| `/api/integrations/google/resync`     | POST   | Trigger a full re-dump.                                                                  |
| `/api/integrations/google/disconnect` | POST   | Revoke + delete connection.                                                              |

CSRF for the OAuth flow is handled with a signed `state` value round-tripped
through a short-lived cookie.

## 9. Failure & edge cases

- **Google API down / 5xx:** write to our DB still succeeds; connection flagged
  `error`; next full resync heals it.
- **Rate limits (429):** v1 relies on low per-user write volume + full-resync
  healing; v2 outbox adds backoff.
- **User revokes access in Google settings:** detected via `invalid_grant` →
  `status='revoked'` → settings prompts reconnect.
- **User deletes the sheet manually:** next sync 404s → we recreate the sheet on
  resync and rebuild the map.
- **Account cascade delete:** connection row is `onDelete: cascade`, so deleting
  the user cleans up tokens.

## 10. Roadmap / hardening (post-v1)

1. **Durable outbox + worker** for guaranteed, retried delivery (replaces
   best-effort dispatch).
2. **Encrypt tokens at rest** with an env-provided key.
3. **Two-way sync** (only if users ask) — needs conflict resolution.
4. Sync **categories** and monthly summaries into extra tabs.

## 11. What we need from Google Cloud (setup checklist)

To be done in the Google Cloud Console (owner action — see the setup section in
the implementation notes):

1. Create a Google Cloud **project**.
2. Enable the **Google Sheets API** and **Google Drive API**.
3. Configure the **OAuth consent screen** (External), add the scopes from §3,
   add the developer's email as a **test user** while unverified.
4. Create an **OAuth 2.0 Client ID** (Web application) with the authorized
   redirect URI `http://localhost:3000/api/integrations/google/callback`
   (and the production URL later).
5. Put the client id / secret into env:
   `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`.
