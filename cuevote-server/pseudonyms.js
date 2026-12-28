// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
//
// The short names under which the operator's tools show people: the server
// (db.js) and the operator's own command (scripts/operator.js) have to come to
// the same one.

const crypto = require('crypto');

// server_config: the key of the hashes. Whoever has it can tell which
// pseudonym belongs to an id, so it never leaves the server.
const KEY_NAME = 'report_key_secret';

const LABELS = Object.freeze({ R: 'reporter-tag', P: 'person-tag' });

/** 8 hex characters of a keyed hash: R-… for a reporter (by their hash), P-… for a person (by their id). */
function pseudonym(secret, prefix, value) {
  return `${prefix}-${crypto.createHmac('sha256', secret).update(`${LABELS[prefix]}:${value}`).digest('hex').slice(0, 8)}`;
}

module.exports = { KEY_NAME, pseudonym };
