// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
//
// TikTok's own player, the only way a page may play a TikTok
// (https://developers.tiktok.com/doc/embed-player). It sits in a frame: this
// page sends it messages and hears what it answers.

import { deviceDetection } from './deviceDetection';

export const TIKTOK_ORIGIN = 'https://www.tiktok.com';

// What the player says of a video it does not play.
export const TIKTOK_ERROR = {
	// Deleted, private, or not to be played outside TikTok.
	GONE: 1001,
	// TikTok limits how often one website may load its player, and says neither
	// where that limit lies nor, in its documentation, that this number means it.
	TOO_MANY: 2005,
	PLAYBACK: 3001,
	// The browser lets nothing start by itself.
	NO_AUTOPLAY: 3002,
};

/**
 * The address of the player with one video. `plays`: it starts by itself,
 * always muted. One that does not start by itself cannot be started from
 * outside later: it has to load again (measured, January 2027).
 */
export function tikTokPlayerSrc(id, { plays = false } = {}) {
	const options = new URLSearchParams({
		autoplay: plays ? '1' : '0',
		// The room goes on to what comes next by itself. Without this, TikTok's
		// suggestions come up in the moment before.
		loop: '1',
		// The bar of the channel has the buttons, for everybody.
		controls: '0',
		// What TikTok suggests in a pause is from the same account.
		rel: '0',
	});
	return `${TIKTOK_ORIGIN}/player/v1/${id}?${options}`;
}

/** What the player in this frame says with a message, as { type, value }, or null. */
export function tikTokSays(event, frame) {
	if (event.origin !== TIKTOK_ORIGIN || !frame || event.source !== frame.contentWindow) return null;
	return typeof event.data?.type === 'string' ? event.data : null;
}

/** Tells the player in this frame to do something. Only one that has spoken listens. */
export function tellTikTok(frame, type, value) {
	frame?.contentWindow?.postMessage({ 'x-tiktok-player': true, type, value }, TIKTOK_ORIGIN);
}

/**
 * Whether TikTok asks for cookies in its player here, once on every device. It
 * does where the browser lets a frame of another website keep any: not in
 * Safari, in nothing else on an iPhone, and not in the two apps (measured,
 * January 2027).
 */
export function asksForCookies() {
	if (typeof navigator === 'undefined' || deviceDetection.isNativeApp()) return false;
	const agent = navigator.userAgent;
	return !/AppleWebKit/.test(agent) || /Chrom|Android/.test(agent);
}
