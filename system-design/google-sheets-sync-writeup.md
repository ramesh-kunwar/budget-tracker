# Building a Google Sheets Backup for a Budget App

_How I mirrored a Postgres-backed budget tracker into each user's own Google
Sheet — and the engineering decisions that mattered more than the code._

## The problem

People don't fully trust finance apps with their data. A backup that lives in
the user's _own_ Google Drive is a genuinely reassuring pitch: your data isn't
hostage to my app. So I built a feature where every transaction a user records
is mirrored into a Google Sheet they own, kept in sync as they add, edit, and
delete.

The interesting part wasn't calling the Sheets API. It was the four or five
decisions I made _before_ writing code — each one a fork where the wrong choice
would have doubled the scope or made the feature fragile.

## Decision 1: one-way, not two-way

The obvious "cool" version is two-way sync: edit a row in the Sheet, watch it
show up in the app. I deliberately didn't build it.

Two-way sync means conflict resolution — what happens when the same transaction
changes in both places? That's a genuinely hard distributed-systems problem, and
it's the wrong problem for a _backup_ feature. The job the user is hiring this
for is "I want my data somewhere safe I control," not "I want to edit from
Sheets." So the app's database stays the single source of truth, and the Sheet
only ever _follows_ it. One arrow, not two.

**Lesson:** scope is a design decision. Naming the user's actual job let me
delete the hardest 80% of the work without losing the value.

## Decision 2: a separate Google connection, not "Log in with Google"

Users sign into the app with email + password. It would have been tempting to
fold Google Sheets access into a "Log in with Google" button — but that conflates
two unrelated things: _identity_ (who you are) and _capability_ (this app may
write to your Drive).

Existing users already have email/password accounts; I can't retroactively turn
them into Google logins. And most of the app must work with no Google connection
at all. So Sheets sync is its own opt-in OAuth flow, entirely separate from
login. The tokens it stores are scoped to _sync_, never to identity.

## Decision 3: the narrowest possible OAuth scope

Google offers broad Drive/Sheets scopes, but the one I requested is
`drive.file` — "create and edit **only files this app created**." The app
literally cannot see the user's other Drive files.

Two payoffs: it's the honest, privacy-preserving choice, and it's dramatically
easier to get through Google's app verification. I designed the whole feature
around _creating_ a sheet in the user's Drive rather than letting them pick an
arbitrary existing one — which keeps me inside that narrow scope.

## Decision 4: how to reflect edits and deletes

Appending a new row is easy. Reflecting an _edit_ or a _delete_ is the hard part
— you have to find the specific row that belongs to transaction `abc123` and
change or remove it.

I gave each transaction's row a stable key: **column A holds the transaction's
UUID**, and the database keeps a map `{ transactionId: rowNumber }`. To edit, I
look up the row and rewrite it. To delete, I remove the row and shift every
row below it up by one in the map.

Crucially, this map is disposable. If it ever drifts — a failed API call, the
user manually editing the sheet — a **full re-dump** rebuilds the sheet and the
map from scratch. That safety net is what makes the whole thing robust: any
inconsistency is one "Resync" button-press away from fixed.

## Decision 5: sync must never break a save

The single most important reliability rule: **if Google is down, the user still
saves their transaction.** The sync fires _after_ the database write commits, as
a non-blocking, fire-and-forget call that catches its own failures. A sync error
is recorded on the connection (surfaced as an "Error" badge with a "Resync"
button) but is _never_ allowed to fail or delay the user's request.

For v1 that's best-effort dispatch. I documented — but deliberately didn't build
— the v2 version: a durable outbox table plus a retry worker with backoff. The
best-effort version is acceptable precisely _because_ the full re-dump can always
heal a dropped sync. Knowing when a simpler mechanism is safe, and why, is the
actual engineering.

## Token lifecycle

Google access tokens live about an hour, so I store a refresh token
(`access_type=offline`) and mint fresh access tokens on demand, refreshing 60
seconds early to avoid expiring mid-request. If the user revokes access in their
Google settings, the refresh call returns `invalid_grant`; I catch that, mark the
connection `revoked`, and prompt them to reconnect. Tokens are secrets — v1
stores them in Postgres (already privileged); encrypting them at rest is a noted
follow-up.

## The shape of it, end to end

```
User adds a transaction
   → POST /api/transactions
   → service writes to Postgres  (source of truth, always succeeds)
   → dispatchSync() fires, non-blocking
       → refresh access token if needed
       → append a row to the user's Google Sheet
       → record { transactionId: rowNumber } in the DB
```

Connect provisions the sheet and dumps existing data. Edit rewrites a row.
Delete removes one and shifts the map. "Resync" re-dumps everything. Disconnect
revokes at Google and forgets the tokens — but leaves the sheet in the user's
Drive, because it's their backup.

## What I'd tell an interviewer

The code is a few hundred lines of fetch calls. What the feature actually
demonstrates is the full-stack surface: OAuth and token lifecycle, a third-party
integration with real failure modes, a data-model decision (the row map),
work that happens outside the request/response cycle, and a UI with connected /
error / revoked states. And underneath all of it, a consistent instinct to
_choose the simpler mechanism and know exactly why it's safe_ — one-way over
two-way, `drive.file` over broad scope, best-effort over an outbox, full re-dump
as the self-healing floor.

The full design, including the failure matrix and the v2 roadmap, is in
[`google-sheets-sync.md`](./google-sheets-sync.md).
