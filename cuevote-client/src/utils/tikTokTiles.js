// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
//
// A TikTok in a list shows TikTok's own player, as small as a cover: TikTok
// gives no picture of a video in any other way. But it limits how often one
// website may load that player, for all visitors together, and a player that
// meets the limit plays nothing. The stage needs it more than a list. So the
// small ones start one after the other, only a few on a page, and none for a
// while once TikTok has refused one.

const MOST = 8;
const ONE_TAKES_MS = 4 * 1000;
const REST_MS = 10 * 60 * 1000;

const waiting = new Set();
const shown = new Set();
let starting = null;
let startingTimer = null;
let restsUntil = 0;

function next() {
	if (starting || shown.size >= MOST || Date.now() < restsUntil) return;
	const [tile] = waiting;
	if (!tile) return;
	waiting.delete(tile);
	shown.add(tile);
	starting = tile;
	// One that never says it has loaded does not hold up the others.
	startingTimer = setTimeout(() => tileLoaded(tile), ONE_TAKES_MS);
	tile();
}

/** A tile asks for its player. `tile` is called once its turn has come. */
export function askForTile(tile) {
	if (shown.has(tile)) return;
	waiting.add(tile);
	next();
}

/** Its player has loaded: the next one may start. */
export function tileLoaded(tile) {
	if (starting !== tile) return;
	clearTimeout(startingTimer);
	starting = null;
	next();
}

/** The tile has left the page, or wants no player any more. */
export function dropTile(tile) {
	waiting.delete(tile);
	shown.delete(tile);
	if (starting === tile) tileLoaded(tile);
	else next();
}

/** TikTok has refused a player: no new ones for a while. */
export function restTiles() {
	restsUntil = Date.now() + REST_MS;
}
