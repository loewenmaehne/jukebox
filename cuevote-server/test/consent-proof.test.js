// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
//
// The proof of a consent to YouTube or Apple: what the server keeps, what it
// does not, and for how long (migrations/020).

require('./helpers/no-network');
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');
const { makeWorkDir, startServer, connect, request } = require('./helpers/server');
const { purgeConsents, CONSENT_KEEP_DAYS } = require('../cleanup-helpers');

const DAY_S = 24 * 60 * 60;
const unixNow = () => Math.floor(Date.now() / 1000);

describe('the proof of a consent', () => {
  let dir;
  let server;
  let raw;
  const sockets = [];

  before(async () => {
    dir = makeWorkDir();
    server = await startServer({ cwd: dir });
    raw = new Database(path.join(dir, 'cuevote.db'));
  });

  after(async () => {
    sockets.forEach((ws) => ws.terminate());
    raw?.close();
    await server?.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const open = async () => {
    const ws = await connect(server.port);
    sockets.push(ws);
    return ws;
  };
  const kept = (id) => (m) => m.type === 'CONSENT_KEPT' && m.payload.id === id;
  const tell = (ws, payload) => request(ws, { type: 'CONSENT', payload }, kept(payload.id));
  const row = (id) => raw.prepare('SELECT * FROM consents WHERE id = ?').get(id);
  /** Sends something, and proves with the answer to a second message that it was passed over. */
  const isPassedOver = async (ws, payload) => {
    const answers = [];
    const listen = (data) => answers.push(JSON.parse(data));
    ws.on('message', listen);
    ws.send(JSON.stringify({ type: 'CONSENT', payload }));
    await request(ws, { type: 'PING' }, (m) => m.type === 'PONG');
    ws.off('message', listen);
    return !answers.some((m) => m.type === 'CONSENT_KEPT' || m.type === 'error');
  };

  it('holds what was allowed, when and for which texts, and nobody\'s name', async () => {
    const ws = await open();
    const id = randomUUID();
    const before = unixNow();
    await tell(ws, { id, to: 'youtube', version: '2027-01-02' });
    const proof = row(id);
    assert.deepEqual(Object.keys(proof).sort(), ['given_at', 'given_to', 'id', 'texts_version', 'withdrawn_at']);
    assert.equal(proof.given_to, 'youtube');
    assert.equal(proof.texts_version, '2027-01-02');
    assert.equal(proof.withdrawn_at, null);
    assert.ok(proof.given_at >= before && proof.given_at <= unixNow());
  });

  it('is stored once, however often a browser tells it', async () => {
    const ws = await open();
    const id = randomUUID();
    await tell(ws, { id, to: 'apple', version: '2027-01-02' });
    raw.prepare('UPDATE consents SET given_at = ? WHERE id = ?').run(1000, id);
    await tell(await open(), { id, to: 'youtube', version: '2028-01-01' });
    assert.deepEqual({ ...row(id) }, { id, given_to: 'apple', texts_version: '2027-01-02', given_at: 1000, withdrawn_at: null });
  });

  it('notes the end of a consent once, and answers for one it does not know', async () => {
    const ws = await open();
    const id = randomUUID();
    await tell(ws, { id, to: 'youtube', version: '2027-01-02' });
    await tell(ws, { id, ended: true });
    assert.ok(row(id).withdrawn_at > 0);
    raw.prepare('UPDATE consents SET withdrawn_at = 2000 WHERE id = ?').run(id);
    await tell(ws, { id, ended: true });
    assert.equal(row(id).withdrawn_at, 2000);
    const unknown = randomUUID();
    await tell(ws, { id: unknown, ended: true });
    assert.equal(row(unknown), undefined);
  });

  it('takes nothing else', async () => {
    const ws = await open();
    const count = () => raw.prepare('SELECT COUNT(*) FROM consents').pluck().get();
    const before = count();
    for (const payload of [
      null, {}, { id: 'me@example.test', to: 'youtube', version: '2027-01-02' }, { id: randomUUID(), to: 'facebook', version: '2027-01-02' },
      { id: randomUUID(), to: 'youtube', version: 'my name is' }, { id: randomUUID(), to: 'youtube' }, { id: randomUUID(), ended: false },
    ]) {
      assert.ok(await isPassedOver(ws, payload), JSON.stringify(payload));
    }
    assert.equal(count(), before);
  });

  it('is not stored when the day is full, and the browser hears nothing', async () => {
    const fill = raw.prepare("INSERT INTO consents (id, given_to, texts_version, given_at) VALUES (?, 'youtube', '2027-01-02', ?)");
    raw.transaction(() => { for (let i = 0; i < 10000; i++) fill.run(`filler-${i}`, unixNow()); })();
    const ws = await open();
    const id = randomUUID();
    assert.ok(await isPassedOver(ws, { id, to: 'youtube', version: '2027-01-02' }));
    assert.equal(row(id), undefined);
    raw.exec("UPDATE consents SET given_at = given_at - 90000 WHERE id LIKE 'filler-%'");
    await tell(ws, { id, to: 'youtube', version: '2027-01-02' });
    assert.ok(row(id));
  });

  it('goes after three years', () => {
    const add = raw.prepare("INSERT INTO consents (id, given_to, texts_version, given_at) VALUES (?, 'youtube', '2027-01-02', ?)");
    const now = unixNow();
    add.run('old', now - CONSENT_KEEP_DAYS * DAY_S - 1);
    add.run('young', now - CONSENT_KEEP_DAYS * DAY_S + 1);
    assert.ok(CONSENT_KEEP_DAYS < 3 * 365);
    purgeConsents(raw, now);
    assert.equal(row('old'), undefined);
    assert.ok(row('young'));
  });
});
