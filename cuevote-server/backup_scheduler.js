// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
const fs = require('fs');
const path = require('path');
const db = require('./db');
const logger = require('./logger');

// GDPR: Backups contain personal data (users table: email, name, picture). Old backups
// are pruned after KEEP_BACKUPS_DAYS so deleted users' data is not retained indefinitely.
const BACKUP_DIR = path.join(__dirname, 'backups');
const BACKUP_INTERVAL = 24 * 60 * 60 * 1000; // 24 hours
const KEEP_BACKUPS_DAYS = 7;

// Ensure backup directory exists and is owner-only (no world/group read).
// Backups contain users, sessions (tokens in plaintext), and bcrypt hashes,
// so any process running as a different user should not be able to slurp them.
if (!fs.existsSync(BACKUP_DIR)) {
	fs.mkdirSync(BACKUP_DIR, { recursive: true });
}
try {
	fs.chmodSync(BACKUP_DIR, 0o700);
} catch (e) {
	logger.warn('[Backup] Could not chmod backup dir to 0700:', e.message);
}

async function runBackup() {
	logger.info('[Backup] Starting database backup...');
	const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
	const filename = `backup-${timestamp}.db`;
	const destination = path.join(BACKUP_DIR, filename);

	try {
		await db.backup(destination);
		// Tighten permissions immediately. Default umask leaves backups
		// world-readable on shared hosting, which would expose every
		// active session token in the DB snapshot.
		try {
			fs.chmodSync(destination, 0o600);
		} catch (e) {
			logger.warn(`[Backup] Could not chmod ${filename} to 0600:`, e.message);
		}
		logger.info(`[Backup] detailed success: ${destination}`);
	} catch (error) {
		logger.error('[Backup] Failed:', error);
	}
	pruneBackups();
}

// Deleted accounts are gone from the backups as well after these days, also
// while new ones fail. The newest stays in any case: it may be the last good one.
function pruneBackups() {
	logger.info('[Backup] Pruning old backups...');
	try {
		const maxAge = KEEP_BACKUPS_DAYS * 24 * 60 * 60 * 1000;
		const files = fs.readdirSync(BACKUP_DIR)
			.map((file) => ({ file, madeAt: fs.statSync(path.join(BACKUP_DIR, file)).mtimeMs }))
			.sort((a, b) => b.madeAt - a.madeAt);
		for (const { file, madeAt } of files.slice(1)) {
			if (Date.now() - madeAt <= maxAge) continue;
			logger.info(`[Backup] Deleting old backup: ${file}`);
			fs.unlinkSync(path.join(BACKUP_DIR, file));
		}
	} catch (error) {
		logger.error('[Backup] Prune failed:', error);
	}
}

function start() {
	logger.info(`[Backup] Scheduler started. Interval: ${BACKUP_INTERVAL / 3600000} hours. Retention: ${KEEP_BACKUPS_DAYS} days.`);

	// A backup soon after startup, so a restart is never a gap in coverage —
	// delayed 10s so it does not compete with the server coming up.
	setTimeout(runBackup, 10000);

	// Schedule periodic
	setInterval(runBackup, BACKUP_INTERVAL);
}

module.exports = {
	start,
	runBackup
};
