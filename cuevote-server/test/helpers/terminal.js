// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert

/**
 * The environment in which a command, and what it starts in turn, takes its
 * pipes for a terminal: both ends, or only the one that is named.
 */
const atATerminal = (...ends) => ({
  NODE_OPTIONS: `--import data:text/javascript,${(ends.length > 0 ? ends : ['stdin', 'stdout']).map((end) => `process.${end}.isTTY=true`).join(';')}`,
});

module.exports = { atATerminal };
