// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
//
// What a stranger sends must not fill the log or stand in it. The real server
// in a child process (helpers/server.js).

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { once } = require('node:events');
const bcrypt = require('bcryptjs');
const WebSocket = require('ws');
const { ORIGIN, makeWorkDir, startServer, joinRoom, waitFor } = require('./helpers/server');

describe('the log', () => {
  let dir;
  let server;
  let ws;

  before(async () => {
    dir = makeWorkDir();
    const cwd = process.cwd();
    process.chdir(dir); // db.js opens ./cuevote.db
    const db = require('../db');
    process.chdir(cwd);
    db.upsertUser({ id: 'host', email: 'host@example.test', name: 'Host', picture: '' });
    db.createRoom({ id: 'locked', name: 'Locked', description: null, owner_id: 'host', color: '', is_public: 0, password: bcrypt.hashSync('right', 4) });
    server = await startServer({ cwd: dir });
    ws = new WebSocket(`ws://127.0.0.1:${server.port}/?clientId=${'a'.repeat(9000)}`, { origin: ORIGIN });
    await once(ws, 'open');
  });

  after(async () => {
    ws?.terminate();
    if (server) await server.stop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  });

  // A wrong password always leaves a line. Once it is there, so is everything before it.
  async function wrongPassword(password) {
    const lines = () => server.logLines().filter(({ event }) => event === 'room_password_wrong');
    const known = lines().length;
    assert.equal((await joinRoom(ws, 'locked', password)).type, 'error');
    await waitFor(() => lines().length > known, { what: 'the line in the log' });
    return lines().at(-1);
  }

  it('cuts the id a browser names itself with, wherever it stands', async () => {
    assert.equal((await wrongPassword('wrong')).clientId, 'a'.repeat(64));
    assert.ok(!server.output().includes('a'.repeat(65)));
  });

  it('quotes nothing of a message that cannot be read', async () => {
    const answer = once(ws, 'message');
    ws.send('{"type":"JOIN_ROOM","payload":{"password":canary-4711}}');
    assert.deepEqual(JSON.parse((await answer)[0]), { type: 'error', message: 'Invalid message format.' });
    await wrongPassword('wrong again');
    assert.ok(!server.output().includes('canary'));
  });
});
