import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, addUser } from './helpers.js';

test('health check responds', async () => {
  const t = await startTestServer();
  const res = await t.request('/api/health');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true });
  await t.close();
});

test('enquiry form creates a lead and sends a thank-you email', async () => {
  const t = await startTestServer();
  const res = await t.request('/api/leads', {
    method: 'POST',
    body: { name: 'Test Person', email: 'test@mail.example', message: 'Hello' },
  });
  assert.equal(res.status, 201);
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM leads').get().n, 1);
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM outbox').get().n, 1);
  await t.close();
});

test('enquiry form rejects a missing email', async () => {
  const t = await startTestServer();
  const res = await t.request('/api/leads', { method: 'POST', body: { name: 'A', message: 'Hi' } });
  assert.equal(res.status, 400);
  await t.close();
});

test('admin can list leads', async () => {
  const t = await startTestServer();
  addUser(t.db, { id: 1, role: 'admin', team: 'sales' });
  await t.request('/api/leads', { method: 'POST', body: { name: 'A', email: 'a@mail.example', message: 'Hi' } });
  const res = await t.request('/api/leads', { userId: 1 });
  assert.equal(res.status, 200);
  assert.equal(res.body.length, 1);
  await t.close();
});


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