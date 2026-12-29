// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
//
// Which backups stay. The scheduler keeps them next to its own file, so it
// runs here as a copy in an empty directory, never on the real ones.

const { it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const DAY = 24 * 60 * 60 * 1000;

let dir;
let scheduler;
let fails;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cuevote-backup-'));
  fs.copyFileSync(path.join(__dirname, '..', 'backup_scheduler.js'), path.join(dir, 'backup_scheduler.js'));
  fs.writeFileSync(path.join(dir, 'logger.js'), 'module.exports = { info() {}, warn() {}, error() {} };');
  fs.writeFileSync(path.join(dir, 'db.js'), 'module.exports = {};');
  fails = false;
  require(path.join(dir, 'db.js')).backup = async (file) => {
    if (fails) throw new Error('disk full');
    fs.writeFileSync(file, 'new');
  };
  scheduler = require(path.join(dir, 'backup_scheduler.js'));
});

afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const kept = () => fs.readdirSync(path.join(dir, 'backups')).map((file) => (file.startsWith('backup-') ? 'new' : file)).sort();

function made(name, daysAgo) {
  const file = path.join(dir, 'backups', name);
  const at = new Date(Date.now() - daysAgo * DAY);
  fs.writeFileSync(file, name);
  fs.utimesSync(file, at, at);
}

it('deletes what is older than a week', async () => {
  made('eight', 8);
  made('six', 6);
  await scheduler.runBackup();
  assert.deepEqual(kept(), ['new', 'six']);
});

it('deletes it also while new backups fail', async () => {
  fails = true;
  made('nine', 9);
  made('eight', 8);
  made('six', 6);
  await scheduler.runBackup();
  assert.deepEqual(kept(), ['six']);
});

it('never deletes the last one', async () => {
  fails = true;
  made('nine', 9);
  made('eight', 8);
  await scheduler.runBackup();
  assert.deepEqual(kept(), ['eight']);
});
