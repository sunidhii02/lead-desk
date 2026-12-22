# AI chat transcript

This is the unedited Muse conversation used while completing the assignment. Photos sent by the user are noted as [photo attached] since they can't be embedded.

**Sunidhi:** this is a assignment i recieved from a company and i have to complete it, explain it to me and guide
[assignment PDF attached]

**Muse:** Got it — let me read the assignment carefully and break it down for you.

**Muse:** Yes, let's do it together, step by step. This is the Marketing Mojito assignment from last night, so your deadline is **tomorrow, Wednesday 23 December, around 11:44 p.m. IST**. They estimate about 5 hours of work, so you're fine on time if we start today.

**What they're actually testing**

You're not building a new app. You're taking over an existing one called **Lead Desk** — it collects enquiries from websites, shows them to sales/accounts teams, and emails a daily summary. Users reported **6 bugs**. For each one you must:

1. Find the *real* cause and fix it with a small, readable change — no rewriting the app
2. Add a test that **fails before your fix and passes after**
3. Write it up in `INCIDENTS.md`: how you found it, what caused it, how you fixed it

They care more about your debugging thinking than fancy code. AI tools are explicitly allowed, but you must include `TRANSCRIPT.md` with your AI chats unedited — so keep this conversation, it's part of your submission.

**The 6 bugs, in plain English**

The README's production notes are deliberate clues. Here's what each bug probably is — treat these as hypotheses to prove in the code, not answers:

1. **Late-night leads missing from the morning summary** → almost certainly a timezone/date-boundary issue in the daily digest. The summary runs at 9 a.m. IST, so check how "yesterday" is calculated vs how lead timestamps are stored.
2. **"Leads today" counter drops to zero on the live site, fine on a laptop** → the counter is probably kept in server memory. In production the API runs on Lambda with several copies running at once that get frozen and shut down, so an in-memory count resets or differs per copy. The fix direction: count from the database.
3. **Leads list takes seconds with a few hundred leads** → likely an N+1 query problem: one query for the list, then one extra query per lead. That hurts because in production every query is a ~10 ms network round trip — 300 leads × 10 ms = 3 seconds.
4. **Sales manager can see Accounts team's leads** → an authorisation bug. Team filtering must be enforced on the server, not just hidden in the UI. Look at `server/lib/access.js` first.
5. **Notes empty on every lead after a migration** → a migration probably renamed or recreated the notes column without copying the data, or the code now reads a different field name. Important: migrations 001–003 have already run in production and must not be edited, so your fix will likely be a *new* migration.
6. **Thank-you message and lead both duplicated** → no protection against double-submits. The form is embedded on client sites and mobile users on slow connections tap Send more than once. Fix direction: make submission idempotent, e.g. a unique key so the same submission can't create two rows.

**How we'll work through each bug**

Same loop every time: reproduce it → write a failing test → make the smallest fix → test passes → commit → write the INCIDENTS.md entry while it's fresh. Commit at least every 30 minutes, as they asked.

**Your first 30 minutes (setup)**

You need Node.js 22.13 or later. Then:

- Fork [github.com/devmojito/lead-desk](https://github.com/devmojito/lead-desk) to your GitHub, and clone your fork
- `npm install`, then `npm run seed` to create the sample database
- `npm run server` in one terminal (API on port 4000), `npm run web` in another (app on port 5173)
- `npm test` to confirm the existing tests pass before you change anything
- Click around as different users from the "Signed in as" menu — try Ravi (sales manager) and see if you can spot bug 4 yourself

**Submission, when we're done:** public GitHub repo with fixes, tests, `INCIDENTS.md` and `TRANSCRIPT.md`, then email the repo link + your resume to hr@marketingmojito.com with the subject "Assignment submission for Software Developer Internship at Marketing Mojito".

Want to start with setup together now, or have you already got it running?

**Sunidhi:** Start setup with me now

**Muse:** Perfect. We'll go checkpoint by checkpoint — you run things on your laptop, tell me what you see, and I'll guide the next step. I verified the setup on my side first so I know exactly what output you should get.

**Checkpoint 1: Fork, clone, install, seed**

1. On your laptop, open [github.com/devmojito/lead-desk](https://github.com/devmojito/lead-desk), sign in to GitHub, and click **Fork** (top right). Keep it public and keep the name `lead-desk`. This fork is what you'll submit, so all your commits must go here — not to their repo.

2. Open a terminal (or VS Code's terminal) and check your versions:
```bash
node -v
git --version
```
Node must be **22.13 or higher**. If it's lower, tell me before going further — the app uses Node's built-in SQLite, so older versions will break in confusing ways.

3. Clone **your fork** (replace `YOUR-USERNAME`):
```bash
git clone https://github.com/YOUR-USERNAME/lead-desk.git
cd lead-desk
code .
```

4. Install and seed the sample data:
```bash
npm install
npm run seed
```
You should see exactly: `Seeded 5 users and 400 leads.`

5. Run the existing tests to get a baseline before changing anything:
```bash
npm test
```
There are 4 existing tests and they should pass. One heads-up: on some Node versions `npm test` itself errors with "Cannot find module .../test" — that's a test-runner quirk, not your fault. If that happens, run this instead and note it down, we'll fix the script later so the graders' command works:
```bash
node --test test/leads.test.js
```

**Then tell me three things:** your Node version, your fork's GitHub link, and whether seed + tests worked (paste any error exactly as shown).

Once that's green, Checkpoint 2 is starting both servers and clicking through the app as different users to spot the bugs with your own eyes before we touch code.

**Sunidhi:** checkpoint 1, where to find fork?
[photo attached]

**Muse:** It's right there in your photo — look under **lead-desk Public**, on the left side:

**Watch 0** → **Fork 36** → ⭐

Click the **Fork** button itself (not the small dropdown arrow next to it). A "Create a new fork" page will open — leave everything as default and click the green **Create fork** button.

You'll know it worked when the URL changes from `github.com/devmojito/lead-desk` to `github.com/YOUR-USERNAME/lead-desk`. That new page is *your* copy — that's the one you'll submit.

Then on your fork's page, click the green **<> Code** button, copy the HTTPS link, and in your terminal:

```bash
git clone <paste-the-link>
cd lead-desk
node -v
npm install
npm run seed
```

Tell me your Node version and whether you see `Seeded 5 users and 400 leads.`

**Sunidhi:** yes

**Muse:** Nice — just to be sure where you are: did the fork get created, or have you also cloned it and run the seed?

If you cloned and seeded, send me your `node -v` output and confirm you saw `Seeded 5 users and 400 leads.` Then we run the tests and start the app.

**Sunidhi:** Cloned and seeded successfully

**Muse:** Excellent, Checkpoint 1 done ✅

**Checkpoint 2: Run the tests, start the app, and see the bugs yourself**

1. In the `lead-desk` folder, run the existing tests:
```bash
npm test
```
If you get a "Cannot find module .../test" error, run `node --test test/leads.test.js` instead — you should see **4 tests pass**. Also send me your `node -v` output when you reply, just so I know your version.

2. Start the backend in that terminal:
```bash
npm run server
```
You should see: `Lead Desk API on http://localhost:4000`. Leave it running.

3. Open a **second terminal** in the same folder (in VS Code: Terminal → New Terminal) and start the frontend:
```bash
npm run web
```
Then open **http://localhost:5173** in your browser.

4. Now explore like a user — there's no login, just a "Signed in as" menu at the top:
   - Sign in as **Ravi Menon** (sales manager). Look at the leads list: can you see leads belonging to the **Accounts** team? That's bug 4 if yes.
   - Open any lead and check its **notes** — empty? That's bug 5.
   - Note the **"Leads today"** counter value, and whether the list felt slow to load (400 seeded leads, bug 3).

Don't fix anything yet — first we observe, then we prove each bug with a test. Tell me what Ravi's screen shows, and a photo is fine if that's easier.

**Sunidhi:** [photo attached]

**Muse:** That's exactly the error I warned about — not your mistake. Your seed worked (`Seeded 5 users and 400 leads`), and the SQLite ExperimentalWarning above it is normal too.

**What's happening:** the `test` script in `package.json` says `node --test test/`, and your Node version treats that folder name as a module to load instead of a folder of tests. Since the brief says all tests must pass with the README commands, fixing this script is a legitimate first small change — and it gives you your first commit, which they want at least every 30 minutes.

Do this now:

1. Confirm the tests themselves pass, and check your Node version:
```bash
node -v
node --test test/leads.test.js
```
You should see **4 pass, 0 fail**.

2. Open `package.json` in VS Code and change this line:
```json
"test": "node --test test/"
```
to:
```json
"test": "node --test \"test/*.test.js\""
```

3. Verify and make your first commit:
```bash
npm test
git add package.json
git commit -m "Fix test script so npm test runs the test files"
git push
```

If `npm test` now shows 4 passing and the push goes through, setup is fully done. Send me your Node version and the test result — then we start the servers and hunt bug 4 (Ravi seeing Accounts leads) first, since it's the security one.

**Sunidhi:** [photo attached]

**Muse:** Setup complete — 4 tests pass, first commit `4c92772` pushed to your fork, **github.com/sunidhii02/lead-desk**. 

Now **Bug 4: sales manager can see Accounts leads**. I verified this whole cycle on my copy, so follow it exactly: failing test first, then fix.

**Step 1 — Look at the suspect file**

Open `server/lib/access.js`. The comment at the top says a manager should see *"every lead in their team"*, but the code says:

```js
if (user.role === 'admin' || user.role === 'manager') return { where: '1 = 1', params: [] };
```

`1 = 1` means "no filter" — so managers get *every* lead, exactly like admins. That's the bug. The comment describes the intended behaviour; the code doesn't match it.

**Step 2 — Add a failing test**

Paste this at the end of `test/leads.test.js`, then run `npm test`. It should **fail** with actual `['accounts', 'sales']` vs expected `['sales']` — that failure is your proof:

```js
test('sales manager cannot see accounts leads', async () => {
  const t = await startTestServer();
  try {
    addUser(t.db, { id: 2, role: 'manager', team: 'sales' });
    await t.request('/api/leads', {
      method: 'POST',
      body: { name: 'Sales Lead', email: 'sales@mail.example', message: 'Hi', team: 'sales' },
    });
    const accounts = await t.request('/api/leads', {
      method: 'POST',
      body: { name: 'Accounts Lead', email: 'accounts@mail.example', message: 'Hi', team: 'accounts' },
    });

    const list = await t.request('/api/leads', { userId: 2 });
    assert.equal(list.status, 200);
    assert.deepEqual(list.body.map((lead) => lead.team), ['sales']);

    const detail = await t.request(`/api/leads/${accounts.body.id}`, { userId: 2 });
    assert.equal(detail.status, 404);
  } finally {
    await t.close();
  }
});
```

Note the test also checks the lead *detail* page — because even with the list fixed, Ravi could open an Accounts lead directly by guessing its ID. Good security fixes close both doors.

**Step 3 — Fix `server/lib/access.js`**

Replace the one line with two:

```js
if (user.role === 'admin') return { where: '1 = 1', params: [] };
if (user.role === 'manager') return { where: 'leads.team = ?', params: [user.team] };
```

**Step 4 — Fix the detail endpoint in `server/app.js`**

In `app.get('/api/leads/:id', ...)`, replace the lead lookup line with:

```js
const scope = leadScope(req.user);
const lead = db
  .prepare(`SELECT * FROM leads WHERE leads.id = ? AND (${scope.where})`)
  .get(Number(req.params.id), ...scope.params);
```

Now an out-of-team lead returns 404, as if it doesn't exist.

**Step 5 — Verify, write up, commit**

```bash
npm test
```
Expect **5 pass, 0 fail**. Then create `INCIDENTS.md` in the repo root with your first entry — put it in your own words, something like: *how you found it* (comment vs code in access.js, confirmed by failing test), *cause* (manager treated same as admin, no team filter; detail endpoint had no scope check at all), *fix* (manager scoped to own team, detail endpoint applies same scope, returns 404).

```bash
git add server/lib/access.js server/app.js test/leads.test.js INCIDENTS.md
git commit -m "Fix managers seeing other teams' leads"
git push
```

Tell me when the test goes red first, then green — or send a photo if anything looks different. Next up after this: bug 6, duplicate leads.

**Sunidhi:** step 3

**Muse:** Step 3, slowly:

1. In VS Code, press **Cmd + P**, type `access.js`, and press Enter. It should open `server/lib/access.js`.

2. Find this line — it's near the top, just under the comments:

```js
if (user.role === 'admin' || user.role === 'manager') return { where: '1 = 1', params: [] };
```

3. Select that whole line and replace it with these two lines:

```js
if (user.role === 'admin') return { where: '1 = 1', params: [] };
if (user.role === 'manager') return { where: 'leads.team = ?', params: [user.team] };
```

4. Press **Cmd + S** to save.

What you just changed: before, admin *and* manager both got `1 = 1` (no filter, see everything). Now only admin sees everything; a manager's query gets `leads.team = ?` with their own team filled in, so Ravi (sales) only gets sales leads.

Don't run the test yet — it will still fail on the detail-page check until step 4. Tell me when step 3 is saved and I'll walk you through step 4 the same way.

**Sunidhi:** Step 3 done — what's step 4?

**Muse:** Step 4 — closing the back door:

1. In VS Code, **Cmd + P**, type `server/app.js`, Enter.

2. Press **Cmd + F**, search for `/api/leads/:id` — you'll land on the lead detail route, around line 81. Right under it is this line:

```js
const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(Number(req.params.id));
```

3. Replace that one line with these four:

```js
const scope = leadScope(req.user);
const lead = db
  .prepare(`SELECT * FROM leads WHERE leads.id = ? AND (${scope.where})`)
  .get(Number(req.params.id), ...scope.params);
```

Careful with the backticks (`` ` ``) around the SQL — they're on the key left of `1` on most keyboards. This reuses the same `leadScope` rule from step 3, so the detail page now follows the same team restriction as the list. If Ravi requests an Accounts lead by ID, the query finds nothing and the existing code below returns 404.

4. **Cmd + S** to save, then in your terminal:

```bash
npm test
```

You should now see **5 pass, 0 fail** — the 4 original tests plus your new "sales manager cannot see accounts leads" test going green. That red → green is exactly what the assignment asks for.

**Sunidhi:** Test still failing

**Muse:** No problem — the error message will tell us exactly which part is off. Send me a photo of the terminal showing the failing test output, especially the lines with **actual** and **expected** (or any red error text).

While you're there, two quick checks:

1. In VS Code, look at the tabs for `access.js` and `app.js` — if a tab shows a **dot ●** instead of an ×, that file isn't saved. Press **Cmd + S** in each and run `npm test` again.
2. Make sure you're running `npm test` from inside the `lead-desk` folder.

If it's still failing after saving, the photo will show me whether it's the list check (`['accounts', 'sales']` — step 3 issue), the detail check (`200` instead of `404` — step 4 issue), or a typo error, and I'll pinpoint the fix.

**Sunidhi:** [photo attached]

**Muse:** Found it — and it's not your code. Look at your terminal title and prompt: you're in a folder called **`craftorium`**, not `lead-desk`. That's why npm says `Missing script: "test"` — that other project has no test script. Your edit in `app.js` behind the terminal actually looks correct.

In that same terminal, run:

```bash
cd ~/lead-desk
pwd
npm test
```

`pwd` should print `/Users/home/lead-desk`, and then the tests should run for real — hopefully **5 pass, 0 fail**.

One extra check while you're there, so I can confirm the step 4 edit landed in the right route:

```bash
grep -n "scope" server/app.js
```

Send me a photo of both outputs.

**Sunidhi:** [photo attached]

**Muse:** Good news: step 3 worked — the list check passed. The failure now is the detail check (`200` instead of `404`), and I can see why from your photo.

Your step 4 edit landed at **line 101**, which is inside the *add-note* route (`/api/leads/:id/notes`) — the second search match. Keep that edit, it's actually good hardening: it stops Ravi adding notes to Accounts leads too.

But the detail route at **line 81** still has the old unfiltered lookup. Fix that one as well:

1. In `app.js`, press **Cmd + G**, type `81`, Enter. You should be on:
```js
app.get('/api/leads/:id', requireUser, (req, res) => {
```
Note `app.get` — not `app.post`.

2. The very next line is the old lookup:
```js
const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(Number(req.params.id));
```
Replace it with the same four lines you used at line 101:
```js
const scope = leadScope(req.user);
const lead = db
  .prepare(`SELECT * FROM leads WHERE leads.id = ? AND (${scope.where})`)
  .get(Number(req.params.id), ...scope.params);
```

3. **Cmd + S**, then `npm test` in the lead-desk terminal.

This time it should be **5 pass, 0 fail**. My fault for not warning you there were two similar routes — the search said "? of 2" in your photo, which was the clue.

**Sunidhi:** [photo attached]
[photo attached]

**Muse:** Your photos confirm it: `200 !== 404` — Ravi can still open the Accounts lead directly, because the edit at line 101 is in the notes route and line 81's detail route is still untouched. The terminal window is covering the exact lines you need to edit, so let's move it out of the way first:

1. Click the **yellow dot** at the top-left of the terminal window to minimise it. Now you can see `app.js` fully.

2. Click in the editor, press **Cmd + G**, type `81`, Enter. Line 81 is:
```js
app.get('/api/leads/:id', requireUser, (req, res) => {
```

3. Line 82 right below it is still the old lookup. Select that whole line and replace it with:
```js
const scope = leadScope(req.user);
const lead = db
  .prepare(`SELECT * FROM leads WHERE leads.id = ? AND (${scope.where})`)
  .get(Number(req.params.id), ...scope.params);
```

4. After the edit, lines 81–86 should read: `app.get(...)` → `const scope` → `const lead = db` → `.prepare(...)` → `.get(...)` → `if (!lead) return res.status(404)...`

5. **Cmd + S** to save. Bring the terminal back (click its icon in the Dock) and run `npm test`.

This time: **5 pass, 0 fail**. Send a photo of lines 81–86 if you're unsure before running it.

**Sunidhi:** done

**Muse:** Run `npm test` — if you see **5 pass, 0 fail**, bug 4 is fixed. Then step 5: write it up and commit before we move on.

**Create `INCIDENTS.md`** in the repo root (VS Code: File → New File, save as `INCIDENTS.md` inside `lead-desk`). Paste this structure and adjust the wording so it sounds like you:

```markdown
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
```

**Commit and push:**

```bash
git add server/lib/access.js server/app.js test/leads.test.js INCIDENTS.md
git commit -m "Fix managers seeing other teams' leads"
git push
```

That's 1 of 6 bugs done, with the red → green test to prove it. Next is bug 6, duplicate leads and thank-you messages.

**Sunidhi:** Bug 4 committed and pushed


**Muse:** Bug 4 done and pushed — 1 of 6. 

**Bug 6: thank-you sent twice, lead appears twice**

The clue is already in the code: the enquiry form generates a `submission_id` for each form and only creates a new one after a successful send (`web/src/EnquiryForm.jsx`). So a double-tap sends the *same* `submission_id` twice. But the server never checks it — no unique constraint in the database, no "have I seen this submission?" check — and it sends the thank-you email *before* inserting the lead. Every retry = new lead + new email. The fix is called **idempotency**: same submission in, same result out, no duplicates. I verified this cycle on my copy.

**Step 1 — Failing test first.** Paste at the end of `test/leads.test.js`, run `npm test`, expect it to fail with `1 !== 2` (two different lead IDs):

```js
test('same submission sent twice creates one lead and one thank-you', async () => {
  const t = await startTestServer();
  try {
    const body = {
      name: 'Double Tap',
      email: 'double@mail.example',
      message: 'Hello',
      submission_id: 'submission-123',
    };
    const [first, second] = await Promise.all([
      t.request('/api/leads', { method: 'POST', body }),
      t.request('/api/leads', { method: 'POST', body }),
    ]);
    assert.equal(first.body.id, second.body.id);
    assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM leads').get().n, 1);
    assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM outbox').get().n, 1);
  } finally {
    await t.close();
  }
});
```

Note it sends both requests *at the same time* with `Promise.all` — that's the real double-tap scenario, not just a slow retry.

**Step 2 — New migration.** Create `server/migrations/004_unique_submission.sql`:

```sql
-- One lead per form submission: double-taps/retries reuse the same submission_id.
CREATE UNIQUE INDEX idx_leads_submission_id
  ON leads(submission_id)
  WHERE submission_id IS NOT NULL;
```

The `WHERE` part means old leads without a submission_id don't clash with each other. Never edit migrations 001–003 — they've already run in production; new changes get new files.

**Step 3 — Fix the POST handler in `server/app.js`.** Find `app.post('/api/leads', ...)` near the top. Replace the block from `const leadTeam = ...` down to the insert `.run(...)` line with:

```js
const leadTeam = TEAMS.includes(team) ? team : 'sales';
const submissionId = typeof submission_id === 'string' && submission_id.trim() ? submission_id.trim() : null;

// Idempotency: a double-tap or retry reuses the same submission_id.
// Return the original lead instead of creating (and emailing) a duplicate.
if (submissionId) {
  const existing = db.prepare('SELECT id FROM leads WHERE submission_id = ?').get(submissionId);
  if (existing) return res.status(200).json({ id: existing.id, duplicate: true });
}

let result;
try {
  result = db
    .prepare('INSERT INTO leads (name, email, phone, message, team, submission_id) VALUES (?, ?, ?, ?, ?, ?)')
    .run(name.trim(), email.trim(), phone ?? null, message.trim(), leadTeam, submissionId);
} catch (err) {
  // A concurrent duplicate won the race; the unique index rejected this one.
  if (submissionId && /UNIQUE constraint failed/.test(err.message)) {
    const existing = db.prepare('SELECT id FROM leads WHERE submission_id = ?').get(submissionId);
    if (existing) return res.status(200).json({ id: existing.id, duplicate: true });
  }
  throw err;
}

await mailer.send({
  to: email,
  subject: 'Thanks for your enquiry',
  body: `Hi ${name.trim()}, thanks for getting in touch. Our ${leadTeam} team will reply shortly.`,
});
```

Three things changed: check for an existing submission first, insert *before* emailing (so the unique index can reject a concurrent duplicate before a second email goes out), and handle that rejection gracefully by returning the original lead.

**Step 4 — Verify and commit:**

```bash
npm run migrate
npm test
```
Expect **6 pass, 0 fail**. Add a `## 6.` entry to INCIDENTS.md (found: form already sends submission_id but server ignores it; cause: no uniqueness check and email sent before insert; fix: unique index + idempotent handler returning the original lead). One honest note worth adding: if production already contains duplicate submission_ids, they'd need cleaning before this migration can apply.

```bash
git add server/app.js server/migrations/004_unique_submission.sql test/leads.test.js INCIDENTS.md
git commit -m "Make enquiry submission idempotent to prevent duplicates"
git push
```

Take it step by step and tell me where you get to — a photo if anything errors.

**Sunidhi:** step 3

**Muse:** Step 3 slowly — this is the biggest edit so far, so we'll be careful with the boundaries.

1. Open `server/app.js`, press **Cmd + G**, type `36`, Enter. You should see:
```js
app.post('/api/leads', async (req, res) => {
```
This is the enquiry form handler, near the top of the file.

2. Just below it, find the line starting `const leadTeam = ...` (around line 41). From that line, select everything down to and including this line:
```js
.run(name.trim(), email.trim(), phone ?? null, message.trim(), leadTeam, submission_id ?? null);
```
That selection includes the old `await mailer.send({...})` block and the old insert. **Stop before** the next line, which starts `if (clock().toDateString() !== counterDay)` — don't delete that or anything below it.

3. Paste this in place of the selection:

```js
const leadTeam = TEAMS.includes(team) ? team : 'sales';
const submissionId = typeof submission_id === 'string' && submission_id.trim() ? submission_id.trim() : null;

// Idempotency: a double-tap or retry reuses the same submission_id.
// Return the original lead instead of creating (and emailing) a duplicate.
if (submissionId) {
  const existing = db.prepare('SELECT id FROM leads WHERE submission_id = ?').get(submissionId);
  if (existing) return res.status(200).json({ id: existing.id, duplicate: true });
}

let result;
try {
  result = db
    .prepare('INSERT INTO leads (name, email, phone, message, team, submission_id) VALUES (?, ?, ?, ?, ?, ?)')
    .run(name.trim(), email.trim(), phone ?? null, message.trim(), leadTeam, submissionId);
} catch (err) {
  // A concurrent duplicate won the race; the unique index rejected this one.
  if (submissionId && /UNIQUE constraint failed/.test(err.message)) {
    const existing = db.prepare('SELECT id FROM leads WHERE submission_id = ?').get(submissionId);
    if (existing) return res.status(200).json({ id: existing.id, duplicate: true });
  }
  throw err;
}

await mailer.send({
  to: email,
  subject: 'Thanks for your enquiry',
  body: `Hi ${name.trim()}, thanks for getting in touch. Our ${leadTeam} team will reply shortly.`,
});
```

4. **Cmd + S** to save. Check the lines right after your paste still show the counter code (`if (clock()...`) and `res.status(201)...` — those stay as they were.

5. In the lead-desk terminal:
```bash
npm run migrate
npm test
```
Expect **6 pass, 0 fail**. The migrate step applies your new `004` migration to your local seeded database.

Send a photo if the selection boundaries look different on your screen.

**Sunidhi:** Step 3 done — testing now

**Muse:** Perfect. If `npm test` shows **6 pass, 0 fail**, finish bug 6 off:

1. Add the `## 6.` entry to INCIDENTS.md — found it via the unused `submission_id`, cause was no uniqueness check plus email-before-insert, fix is the unique index and idempotent handler.
2. Commit and push:
```bash
git add server/app.js server/migrations/004_unique_submission.sql test/leads.test.js INCIDENTS.md
git commit -m "Make enquiry submission idempotent to prevent duplicates"
git push
```

If there's an error instead, send me a photo of it and we'll read it together.

**Sunidhi:** 1.

**Muse:** Just to check — does "1." mean the INCIDENTS.md entry is done? And did `npm test` show **6 pass, 0 fail**?

If yes to both, run the commit commands from my last message and bug 6 is officially done — 2 of 6.

**Sunidhi:** Tests pass, need help with INCIDENTS

**Muse:** Tests passing means the fix works. Open `INCIDENTS.md`, go to the very end of the file (Cmd + ↓), and paste this entry below your bug 4 one. Tweak a few words so it reads like you:

```markdown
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
```

Save with **Cmd + S**, then commit:

```bash
git add server/app.js server/migrations/004_unique_submission.sql test/leads.test.js INCIDENTS.md
git commit -m "Make enquiry submission idempotent to prevent duplicates"
git push
```

**Sunidhi:** Bug 6 committed and pushed

**Muse:** 2 of 6 done. This next one is the most satisfying — a one-word bug.

**Bug 5: notes empty on every lead after the migration**

Open `server/migrations/003_notes_content.sql`:

```sql
ALTER TABLE notes ADD COLUMN content TEXT;
UPDATE notes SET content = body WHERE content IS NOT NULL;
```

See it? The migration adds a new `content` column, then copies the old `body` text into it — but only `WHERE content IS NOT NULL`. The column was *just* added, so `content` is NULL for every existing note. The UPDATE matches zero rows and copies nothing. It should have been `IS NULL`. Meanwhile the lead detail page reads `notes.content`, so every old note shows empty. The data isn't lost — it's still sitting in `body`.

Important: you **cannot** just fix migration 003. It has already run in production, and the migration runner never re-runs a file it has recorded. Editing it would change nothing for production and make your repo disagree with what's deployed. The correct fix is a *new* migration that backfills what 003 missed.

**Step 1 — Failing test.** Paste at the end of `test/leads.test.js`, run `npm test`, expect failure with actual `null`:

```js
test('notes written before the content migration still show their text', async () => {
  const t = await startTestServer();
  try {
    addUser(t.db, { id: 1, role: 'admin', team: 'sales' });
    const lead = await t.request('/api/leads', {
      method: 'POST',
      body: { name: 'A', email: 'a@mail.example', message: 'Hi' },
    });
    // A pre-migration note: text lives in body, content is still NULL.
    t.db
      .prepare('INSERT INTO notes (lead_id, author_id, body) VALUES (?, ?, ?)')
      .run(lead.body.id, 1, 'Called, waiting on a reply.');

    const detail = await t.request(`/api/leads/${lead.body.id}`, { userId: 1 });
    assert.equal(detail.status, 200);
    assert.equal(detail.body.notes[0].text, 'Called, waiting on a reply.');
  } finally {
    await t.close();
  }
});
```

**Step 2 — Backfill migration.** Create `server/migrations/005_backfill_notes_content.sql` (005 because 004 was bug 6):

```sql
-- Migration 003 copied body to content only WHERE content IS NOT NULL,
-- but content had just been added, so it was NULL for every existing note
-- and nothing was copied. Backfill the rows it missed.
UPDATE notes SET content = body WHERE content IS NULL;
```

**Step 3 — Defensive read.** In `server/app.js`, find the notes query in the lead detail route and change `notes.content AS text` to:

```sql
COALESCE(notes.content, notes.body) AS text
```

`COALESCE` means "use content, but if it's NULL, fall back to body". The migration fixes the stored data; this makes the page robust for any row that somehow still has NULL content while `body` is kept.

**Step 4 — Verify, write up, commit:**

```bash
npm run migrate
npm test
```
Expect **7 pass, 0 fail**. Add the `## 5.` INCIDENTS entry (found: read migration 003; cause: `IS NOT NULL` where `IS NULL` was meant, so the backfill copied zero rows; fix: new backfill migration — 003 itself must not be edited since it already ran in production — plus COALESCE on read).

```bash
git add server/app.js server/migrations/005_backfill_notes_content.sql test/leads.test.js INCIDENTS.md
git commit -m "Backfill notes content missed by migration 003"
git push
```

**Sunidhi:** Bug 5 committed and pushed

**Muse:** Halfway — 3 of 6 done.

**Bug 3: leads list takes several seconds with a few hundred leads**

This is the classic **N+1 query** problem. Look at the list handler in `server/app.js` (`app.get('/api/leads', ...)`): it fetches all leads in one query, then *for each lead* runs two more queries — one for the owner's name, one to count notes. With 400 leads that's 801 queries. On your laptop that's invisible, but the README says production's database is a hosted service where every query is a ~10 ms network round trip: 801 × 10 ms ≈ **8 seconds**. That matches the report exactly.

**Step 1 — Failing test.** This one counts queries instead of timing, because timing tests are flaky. Paste at the end of `test/leads.test.js` and run `npm test` — expect failure: `expected at most 2 queries, got 42` (20 leads × 2 + user + list):

```js
test('leads list does not run a query per lead', async () => {
  const t = await startTestServer();
  try {
    addUser(t.db, { id: 1, role: 'admin', team: 'sales' });
    addUser(t.db, { id: 2, role: 'manager', team: 'sales' });
    const insertLead = t.db.prepare(
      "INSERT INTO leads (name, email, message, team, owner_id) VALUES (?, ?, 'Hi', 'sales', 2)",
    );
    const insertNote = t.db.prepare('INSERT INTO notes (lead_id, author_id, body, content) VALUES (?, 2, ?, ?)');
    for (let i = 0; i < 20; i++) {
      const { lastInsertRowid } = insertLead.run(`Lead ${i}`, `lead${i}@mail.example`);
      insertNote.run(lastInsertRowid, 'Note', 'Note');
    }

    const originalPrepare = t.db.prepare.bind(t.db);
    let queries = 0;
    t.db.prepare = (...args) => {
      queries += 1;
      return originalPrepare(...args);
    };
    const res = await t.request('/api/leads', { userId: 1 });
    t.db.prepare = originalPrepare;

    assert.equal(res.status, 200);
    assert.equal(res.body.length, 20);
    assert.equal(res.body[0].owner_name, 'User 2');
    assert.equal(res.body[0].notes_count, 1);
    // One query for the user, one for the list. Not two extra per lead.
    assert.ok(queries <= 2, `expected at most 2 queries, got ${queries}`);
  } finally {
    await t.close();
  }
});
```

The `owner_name` and `notes_count` assertions matter too — they prove the faster version returns exactly the same data.

**Step 2 — Replace the handler body.** In `app.get('/api/leads', ...)` (search with the comma, so you don't land on the detail route), replace everything from `const scope = leadScope(req.user);` down to `res.json(rows);` with:

```js
const scope = leadScope(req.user);
// One query with JOINs instead of two extra queries per lead (N+1),
// which is slow when every query is a network round trip.
const rows = db
  .prepare(
    `SELECT leads.*, users.name AS owner_name, COUNT(notes.id) AS notes_count
     FROM leads
     LEFT JOIN users ON users.id = leads.owner_id
     LEFT JOIN notes ON notes.lead_id = leads.id
     WHERE ${scope.where}
     GROUP BY leads.id
     ORDER BY leads.created_at DESC`,
  )
  .all(...scope.params);

res.json(rows);
```

`LEFT JOIN` keeps leads that have no owner or no notes (they'd vanish with a plain JOIN), and `COUNT(notes.id)` counts 0 for note-less leads. The team scope from bug 4 still applies.

**Step 3 — Verify, write up, commit:**

```bash
npm test
```
Expect **8 pass, 0 fail**. INCIDENTS entry `## 3.`: found by reading the list handler and doing the maths against the README's 10 ms/query; cause N+1; fix single JOIN query, same response shape, query-count test guards it.

```bash
git add server/app.js test/leads.test.js INCIDENTS.md
git commit -m "Fix N+1 queries in leads list with a single JOIN query"
git push
```

**Sunidhi:** bug 5 in incidents md ?

**Muse:** Here's the bug 5 entry — paste it into `INCIDENTS.md` (tweak the wording a little so it sounds like you):

```markdown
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
```

If you already committed bug 5 without this entry, no problem — just add it now and include `INCIDENTS.md` in your bug 3 commit, or make a tiny separate commit:

```bash
git add INCIDENTS.md
git commit -m "Add bug 5 write-up to INCIDENTS.md"
git push
```

Then carry on with bug 3 from my previous message.

**Sunidhi:** [photo attached]

**Muse:** I can see the bug 5 entry in your editor (line 46 onwards) — but git says "no changes added to commit", which means **INCIDENTS.md isn't saved yet**. Git only sees what's on disk, not what's in the editor.

1. Click into the INCIDENTS.md editor and press **Cmd + S**.
2. Then in the terminal:
```bash
git add INCIDENTS.md
git commit -m "Add bug 5 write-up to INCIDENTS.md"
git push
```

Also, that `modified: package-lock.json` line — that's just `npm install` touching the lockfile on your machine. Don't commit it; clean it up with:

```bash
git restore package-lock.json
```

That discards the lockfile change and keeps your repo tidy. After the push, you're on bug 3 from my earlier message — the N+1 leads list.

**Sunidhi:** bug 3

**Muse:** Bug 3, step by step. This is the slow leads list — the handler runs **two extra database queries for every lead** (owner name + notes count), so 400 leads = 801 queries, and at ~10 ms per query in production that's about 8 seconds.

**Step 1 — Failing test.** Open `test/leads.test.js`, go to the end (Cmd + ↓), paste this, save, and run `npm test`:

```js
test('leads list does not run a query per lead', async () => {
  const t = await startTestServer();
  try {
    addUser(t.db, { id: 1, role: 'admin', team: 'sales' });
    addUser(t.db, { id: 2, role: 'manager', team: 'sales' });
    const insertLead = t.db.prepare(
      "INSERT INTO leads (name, email, message, team, owner_id) VALUES (?, ?, 'Hi', 'sales', 2)",
    );
    const insertNote = t.db.prepare('INSERT INTO notes (lead_id, author_id, body, content) VALUES (?, 2, ?, ?)');
    for (let i = 0; i < 20; i++) {
      const { lastInsertRowid } = insertLead.run(`Lead ${i}`, `lead${i}@mail.example`);
      insertNote.run(lastInsertRowid, 'Note', 'Note');
    }

    const originalPrepare = t.db.prepare.bind(t.db);
    let queries = 0;
    t.db.prepare = (...args) => {
      queries += 1;
      return originalPrepare(...args);
    };
    const res = await t.request('/api/leads', { userId: 1 });
    t.db.prepare = originalPrepare;

    assert.equal(res.status, 200);
    assert.equal(res.body.length, 20);
    assert.equal(res.body[0].owner_name, 'User 2');
    assert.equal(res.body[0].notes_count, 1);
    // One query for the user, one for the list. Not two extra per lead.
    assert.ok(queries <= 2, `expected at most 2 queries, got ${queries}`);
  } finally {
    await t.close();
  }
});
```

This test counts database queries instead of measuring time, because timing tests are flaky. It should **fail** with: `expected at most 2 queries, got 42` — that's 20 leads × 2 extra queries, plus the user lookup and the list query. That failure is your proof of the bug.

Tell me when you see it, and I'll walk you through step 2, the JOIN fix.

**Sunidhi:** Test failed with 42 queries — step 2

**Muse:** 42 queries for 20 leads — bug proven. 

**Step 2 — The JOIN fix:**

1. Open `server/app.js`, press **Cmd + F**, search for `app.get('/api/leads',` — with the comma, so you land on the list route, not the detail route (`/api/leads/:id`).

2. Select everything from `const scope = leadScope(req.user);` down to and including `res.json(rows);` — that whole block with the `.map(...)` inside it. Stop before the closing `});` of the route.

3. Paste this in its place:

```js
const scope = leadScope(req.user);
// One query with JOINs instead of two extra queries per lead (N+1),
// which is slow when every query is a network round trip.
const rows = db
  .prepare(
    `SELECT leads.*, users.name AS owner_name, COUNT(notes.id) AS notes_count
     FROM leads
     LEFT JOIN users ON users.id = leads.owner_id
     LEFT JOIN notes ON notes.lead_id = leads.id
     WHERE ${scope.where}
     GROUP BY leads.id
     ORDER BY leads.created_at DESC`,
  )
  .all(...scope.params);

res.json(rows);
```

`LEFT JOIN` keeps leads with no owner or no notes in the list, and your bug 4 team scope still applies through `scope.where`.

4. **Cmd + S**, then `npm test` — expect **8 pass, 0 fail**, with the query count down from 42 to 2.

**Step 3 — INCIDENTS entry** (paste at the end of INCIDENTS.md, save):

```markdown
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
```

**Step 4 — Commit** (this also picks up the bug 5 INCIDENTS entry if it's still uncommitted — just make sure the file is saved first):

```bash
git add server/app.js test/leads.test.js INCIDENTS.md
git commit -m "Fix N+1 queries in leads list with a single JOIN query"
git push
```

**Sunidhi:** Step2
[photo attached]

**Muse:** Stop — don't paste over that selection. In your photo, the highlighted block (lines 100–104) is inside the **detail** route, `app.get('/api/leads/:id', ...)`. That's your bug 4 fix; leave it exactly as it is.

The block you need to replace is the one **above** it, in the list route. In your photo it's the section starting with `app.get('/api/leads', ...)` and containing `const rows = leads.map(...)`, ending at `res.json(rows);` just before the detail route. Select from `const scope = leadScope(req.user);` in *that* route down to `res.json(rows);`, and paste the JOIN version from my last message there.

One more thing I spotted in your photo, at line 117:

```js
app.get('/notes', requireUser, (req, res) => {
```

That route got changed at some point — it should be:

```js
app.post('/api/leads/:id/notes', requireUser, (req, res) => {
```

The web app adds notes with `POST /leads/:id/notes`, so as it stands, adding a note from the UI is broken. Fix that line too, save with **Cmd + S**, then run `npm test` — expect **8 pass, 0 fail**. Mention the route restoration in your bug 3 commit message or make it a tiny separate commit; either is fine, but don't leave it broken.

**Sunidhi:** step 2

**Muse:** Step 2, using the exact line numbers from your photo:

1. Click anywhere to clear that blue selection in the detail route. Don't change lines 99–104.

2. Go to **line 84**: `app.get('/api/leads', requireUser, (req, res) => {` — this is the list route, the one we want.

3. Select **lines 85 to 96**: click at the start of line 85 (`const scope = leadScope(req.user);`), then Shift + click at the end of line 96 (`res.json(rows);`). The selection should include the `const leads = db...` query and the whole `leads.map(...)` block — and nothing from line 99 onwards.

4. Paste this over the selection:

```js
const scope = leadScope(req.user);
// One query with JOINs instead of two extra queries per lead (N+1),
// which is slow when every query is a network round trip.
const rows = db
  .prepare(
    `SELECT leads.*, users.name AS owner_name, COUNT(notes.id) AS notes_count
     FROM leads
     LEFT JOIN users ON users.id = leads.owner_id
     LEFT JOIN notes ON notes.lead_id = leads.id
     WHERE ${scope.where}
     GROUP BY leads.id
     ORDER BY leads.created_at DESC`,
  )
  .all(...scope.params);

res.json(rows);
```

5. Also fix line 117: change `app.get('/notes',` to `app.post('/api/leads/:id/notes',` — that route name got altered earlier and adding notes from the UI is broken until it's restored.

6. **Cmd + S**, then `npm test` in the lead-desk terminal. Expect **8 pass, 0 fail**.

**Sunidhi:** 5 point fix ?

**Muse:** Point 5 is just one line. In `server/app.js`, press **Cmd + F** and search for:

```
app.get('/notes'
```

You'll land on a line that reads:

```js
app.get('/notes', requireUser, (req, res) => {
```

Change only the beginning of that line so it reads:

```js
app.post('/api/leads/:id/notes', requireUser, (req, res) => {
```

Two changes in one: `get` → `post`, and `'/notes'` → `'/api/leads/:id/notes'`. Leave everything after the comma exactly as it is — don't touch the lines below it.

Why: the web app adds a note by sending `POST /leads/<id>/notes`. With the route registered as `GET /notes`, that request matches nothing and adding notes fails. This line got altered during an earlier edit; restoring it brings back the original route.

Then **Cmd + S** and run `npm test` — expect **8 pass, 0 fail**.

**Sunidhi:** [photo attached]

**Muse:** Good, I can see the JOIN fix is in — `const rows = db` at line 88 with `.all(...scope.params)` at line 98. And you're already on the right line for point 5: **line 121**, highlighted in your photo.

Change line 121 from:

```js
app.get('/notes', requireUser, (req, res) => {
```

to:

```js
app.post('/api/leads/:id/notes', requireUser, (req, res) => {
```

Only that line — lines 122 onwards stay as they are.

Then press **Cmd + S** (your app.js tab shows a dot ●, so it isn't saved yet) and run `npm test`. Expect **8 pass, 0 fail**.

**Sunidhi:** Done — 8 tests pass

**Muse:** 8 pass — bug 3 fixed, and the notes route is restored. Now write it up and commit before moving on.

**1. INCIDENTS.md** — paste at the end, save with Cmd + S (this also saves the bug 5 entry if it's still sitting unsaved):

```markdown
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
(user lookup plus list) regardless of lead count. I also restored the
add-note route to POST /api/leads/:id/notes, which had been altered
during an earlier edit.
```

**2. Commit and push:**

```bash
git restore package-lock.json
git add server/app.js test/leads.test.js INCIDENTS.md
git commit -m "Fix N+1 queries in leads list with a single JOIN query"
git push
```

That's 4 of 6. Remaining: bug 1 (late-night leads missing from the morning summary) and bug 2 (counter dropping to zero) — both are date/time issues, so we'll do them together next.

**Sunidhi:** Bug 3 pushed — bug 1 next

**Muse:** 4 of 6 done. **Bug 1: late-night leads missing from the morning summary.**

Look at `server/lib/digest.js`. The window for "yesterday in IST" is built like this:

```js
const start = new Date(`${ymd}T00:00:00`);
const end = new Date(`${ymd}T23:59:59.999+05:30`);
```

Spot the asymmetry: `end` has the `+05:30` IST offset, `start` doesn't. A date-time with no offset is read in the **server's local timezone**. The README claims Lambda in Mumbai means the clock is IST — but Lambda always runs in **UTC** regardless of region. So in production, `start` is midnight UTC = **5:30 a.m. IST**, and every lead that arrived between midnight and 5:30 a.m. IST falls before the window and never appears in any summary. On your Mac (set to IST) it works fine, which is why this only bites live.

**Step 1 — Failing test.** Paste at the end of `test/leads.test.js`, save, `npm test`:

```js
test('digest includes leads from after midnight IST', async () => {
  const previousTz = process.env.TZ;
  process.env.TZ = 'UTC'; // Lambda runs in UTC, even in the Mumbai region
  // 9:00 AM IST on 22 Dec, so the digest covers 21 Dec IST.
  const t = await startTestServer({ clock: () => new Date('2026-12-22T03:30:00Z') });
  try {
    const insert = t.db.prepare(
      "INSERT INTO leads (name, email, message, team, created_at) VALUES (?, ?, 'Hi', 'sales', ?)",
    );
    insert.run('Late Night', 'late@mail.example', '2026-12-20T19:00:00.000Z'); // 00:30 IST, 21 Dec
    insert.run('Daytime', 'day@mail.example', '2026-12-21T10:00:00.000Z'); // 15:30 IST, 21 Dec

    const res = await t.request('/api/internal/digest', { method: 'POST' });
    assert.equal(res.body.date, '2026-12-21');
    assert.equal(res.body.count, 2);
  } finally {
    await t.close();
    if (previousTz === undefined) delete process.env.TZ;
    else process.env.TZ = previousTz;
  }
});
```

The `TZ = 'UTC'` line is the key part — without it, the test would pass on your IST Mac even with the bug present, proving nothing. With it, expect failure: **count is 1, expected 2** — the 00:30 IST lead is missing, exactly as reported.

**Sunidhi:** Test failed: count 1 not 2 — step 2

**Muse:** Count 1 instead of 2 — the late-night lead vanished, bug proven.

**Step 2 — Fix.** Open `server/lib/digest.js`. Two small edits:

1. The comment above `start` says local midnight is IST midnight. Replace that comment and the `start` line:

```js
// Lambda runs in UTC even in the Mumbai region, so pin both ends
// of the window to IST explicitly instead of using server-local time.
const start = new Date(`${ymd}T00:00:00+05:30`);
```

The only code change is adding `+05:30` — now `start` matches `end`, and the window is a true IST day no matter what timezone the server is in.

2. Save (Cmd + S), run `npm test` — expect **9 pass, 0 fail**.

**Step 3 — INCIDENTS entry** (paste at end, save):

```markdown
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
```

**Step 4 — Commit:**

```bash
git add server/lib/digest.js test/leads.test.js INCIDENTS.md
git commit -m "Pin digest window start to IST so late-night leads are included"
git push
```

That's 5 of 6. Last one is bug 2, the counter dropping to zero.

**Sunidhi:** Bug 1 pushed — bug 2 next

**Muse:** 5 of 6. **Bug 2: "Leads today" counter drops to zero on the live site.**

In `server/app.js` near the top:

```js
let leadsToday = 0;
let counterDay = clock().toDateString();
```

The counter lives in one process's memory. On your laptop there's one process that never restarts, so it works. In production, the README says Lambda runs **several copies** of the API at once and idle copies get frozen and shut down. So a lead increments the counter on copy A, the dashboard asks copy B (still 0), or copy A restarts and forgets everything. The count was never in the database — that's the bug.

**Step 1 — Failing test.** This simulates a fresh Lambda copy: leads already exist in the database for today, but this process just started. Paste at the end of `test/leads.test.js`, save, `npm test`:

```js
test('leads today counter survives a restart', async () => {
  // 9:00 AM IST on 22 Dec. Fresh process, like a new Lambda copy:
  // today's leads are in the database but not in this process's memory.
  const t = await startTestServer({ clock: () => new Date('2026-12-22T03:30:00Z') });
  try {
    const insert = t.db.prepare(
      "INSERT INTO leads (name, email, message, team, created_at) VALUES (?, ?, 'Hi', 'sales', ?)",
    );
    insert.run('Early', 'early@mail.example', '2026-12-21T19:00:00.000Z'); // 00:30 IST, 22 Dec
    insert.run('Morning', 'morning@mail.example', '2026-12-22T02:00:00.000Z'); // 07:30 IST, 22 Dec
    insert.run('Yesterday', 'yday@mail.example', '2026-12-21T18:00:00.000Z'); // 23:30 IST, 21 Dec

    const res = await t.request('/api/stats');
    assert.equal(res.body.leadsToday, 2);
  } finally {
    await t.close();
  }
});
```

Expect failure: **0 instead of 2** — the fresh process knows nothing about the leads already in the database. Note the boundary cases too: 00:30 IST today counts, 23:30 IST yesterday doesn't, so the fix has to use the IST day, same as bug 1.

**Sunidhi:** Test failed: 0 not 2 — step 2

**Muse:** 0 instead of 2 — fresh process, empty memory, bug proven. The fix: stop counting in memory, count from the database instead. Three edits in `server/app.js`:

**Edit 1 — Delete the counter variables** near the top:

```js
// Counter for the dashboard. Reset when the day changes.
let leadsToday = 0;
let counterDay = clock().toDateString();
```

Delete all three lines.

**Edit 2 — Delete the increment** in the enquiry handler. Search for `leadsToday += 1` and delete that whole block:

```js
if (clock().toDateString() !== counterDay) {
  counterDay = clock().toDateString();
  leadsToday = 0;
}
leadsToday += 1;
```

Leave the `res.status(201)...` line after it untouched.

**Edit 3 — Replace the stats handler.** Search for `app.get('/api/stats'` and replace the whole route with:

```js
app.get('/api/stats', (req, res) => {
  // Count from the database for the current IST day. An in-memory
  // counter resets whenever a Lambda copy restarts and disagrees
  // between copies running at the same time.
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const ymd = new Date(clock().getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
  const start = new Date(`${ymd}T00:00:00+05:30`);
  const end = new Date(`${ymd}T23:59:59.999+05:30`);
  const { count } = db
    .prepare('SELECT COUNT(*) AS count FROM leads WHERE created_at >= ? AND created_at <= ?')
    .get(start.toISOString(), end.toISOString());
  res.json({ leadsToday: count });
});
```

Save, `npm test` — expect **10 pass, 0 fail**. Every Lambda copy now reads the same database, so restarts and parallel copies can't lose the count, and "today" means the IST day, consistent with bug 1.

**INCIDENTS entry:**

```markdown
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
```

**Commit:**

```bash
git add server/app.js test/leads.test.js INCIDENTS.md
git commit -m "Count leads today from the database instead of process memory"
git push
```

That's all six bugs. After this push we do final checks: clean-clone test run, TRANSCRIPT.md, and the submission email.

**Sunidhi:** All 6 pushed — final checks
