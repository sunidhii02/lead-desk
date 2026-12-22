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