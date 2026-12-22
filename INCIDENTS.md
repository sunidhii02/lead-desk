# Incidents

## 4. Sales manager could see Accounts team leads

**How I found it:** The comment in `server/lib/access.js` says a manager
should see every lead in their team, but the code treated managers the
same as admins. I wrote a test where a sales manager lists leads when a
sales and an accounts lead exist; it failed because both leads came back.
The test also showed the manager could open the accounts lead directly
by ID (200 instead of 404).

**Cause:** `leadScope` returned `1 = 1` (no filter) for both admin and
manager roles. Separately, the lead detail and add-note endpoints looked
leads up by ID with no scope check at all.

**Fix:** Only admins get the unfiltered scope now; managers are scoped
with `leads.team = ?` using their own team. The detail and add-note
endpoints apply the same scope to their lookup, so an out-of-team lead
returns 404. Covered by the test "sales manager cannot see accounts leads".


## 6. Thank-you message and lead duplicated

**How I found it:** The enquiry form already generates a `submission_id`
per form and only creates a new one after a successful send, so a
double-tap sends the same submission_id twice. Checking the server, that
ID was stored but never checked. I wrote a test sending the same
submission twice at the same time; it failed with two different lead IDs.

**Cause:** No uniqueness on `submission_id` in the database and no
existing-submission check in the handler, so every retry created a new
lead. The thank-you email was also sent before the insert, so duplicates
were emailed before anything could reject them.

**Fix:** Made submission idempotent. Migration
`004_unique_submission.sql` adds a unique index on `submission_id`
(where it is not null). The handler now returns the original lead if the
submission_id already exists, inserts before emailing so a concurrent
duplicate is rejected by the index, and treats that rejection as a
duplicate instead of an error. Covered by the test "same submission sent
twice creates one lead and one thank-you". Note: existing duplicate
submission_ids in production would need cleaning before the migration
can apply.


## 5. Notes empty on every lead after the migration

**How I found it:** I read migration `003_notes_content.sql`, which adds
a new `content` column to notes and copies the old `body` text into it.
The copy condition looked backwards, so I wrote a test with a
pre-migration note (text in `body`, `content` NULL) and checked the lead
detail response; the note text came back null.

**Cause:** The migration ran
`UPDATE notes SET content = body WHERE content IS NOT NULL`, but the
`content` column had just been added, so it was NULL for every existing
note and the update matched zero rows. The lead detail page reads
`notes.content`, so all old notes showed empty. The data was not lost;
it was still in `body`.

**Fix:** I did not edit migration 003, because it has already run in
production and the migration runner would never re-run it. Instead I
added migration `005_backfill_notes_content.sql` with
`UPDATE notes SET content = body WHERE content IS NULL` to backfill the
rows 003 missed, and changed the detail query to
`COALESCE(notes.content, notes.body)` so any row still missing content
falls back to body. Covered by the test "notes written before the
content migration still show their text".


## 3. Leads list took several seconds

**How I found it:** Reading the list handler, it fetched all leads and
then ran two more queries per lead (owner name and notes count). The
README says production queries are ~10 ms network round trips, so 400
leads meant about 801 queries and roughly 8 seconds. I wrote a test
counting queries for 20 leads; it showed 42.

**Cause:** N+1 queries: one query for the list plus two per row.

**Fix:** One query using LEFT JOINs to users and notes with
COUNT(notes.id) and GROUP BY leads.id, returning the same owner_name
and notes_count fields. The query-count test now passes at 2 queries
(user lookup plus list) regardless of lead count.


## 1. Late-night leads missing from the morning summary

**How I found it:** In digest.js the window end had the +05:30 offset
but the start did not, so the start was read in server-local time.
The README assumed Lambda in Mumbai runs on IST, but Lambda always
runs in UTC, making the window start at 5:30 AM IST. I wrote a test
forcing TZ=UTC with a lead at 00:30 IST; the digest counted 1 of 2.

**Cause:** Missing timezone offset on the digest window start, so
leads arriving between midnight and 5:30 AM IST fell outside every
summary window. It worked locally because my machine is set to IST.

**Fix:** Added +05:30 to the start time so both ends of the window
are pinned to IST regardless of server timezone, and corrected the
comment.


## 2. "Leads today" counter dropped to zero on the live site

**How I found it:** The counter was a variable in process memory,
incremented on each enquiry. The README says Lambda runs several
copies of the API at once and idle copies are shut down, so the
count reset on restart and differed between copies. I wrote a test
with today's leads already in the database and a fresh process;
stats returned 0 instead of 2.

**Cause:** Dashboard state kept in one process's memory instead of
the shared database. It worked locally with a single long-lived
process.

**Fix:** Removed the in-memory counter and made /api/stats count
leads in the database for the current IST day, using explicit
+05:30 boundaries like the digest.