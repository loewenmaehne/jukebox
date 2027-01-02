// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { TIKTOK_ERROR, tellTikTok, tikTokSays } from '../utils/tikTokPlayer';
import { restTiles } from '../utils/tikTokTiles';
import { useLatestRef } from './useLatestRef';

// What the player says it does.
const ENDED = 0;
const PLAYING = 1;
const PAUSED = 2;

// How far a TikTok may be from the room, in seconds. It has ten of them
// perhaps, and it loads in one piece: a jump costs next to nothing.
const AWAY_S = 2;
// Near its end it is left alone: the next one is on its way.
const ENDING_S = 1;
// After a jump, and after the room has heard of it, the room's clock settles.
const SETTLES_MS = 4 * 1000;
// What the player does within this time after a word of this page is its answer.
const ANSWER_MS = 1500;
// A pause that the next state follows within this time is no pause: a TikTok
// says so at its end, and when it jumps.
const CERTAIN_MS = 400;
// A player that does not start within this time does not work here.
const STARTS_WITHIN_MS = 12 * 1000;
// One that could not play gets this many more tries, each after this long.
const TRIES = 2;
const AGAIN_AFTER_MS = 8 * 1000;

/**
 * Plays one TikTok in TikTok's own player, along with the room.
 *
 * @param {object} options
 * @param {boolean} options.plays whether it should play now
 * @param {boolean} options.isMuted
 * @param {number} options.volume 0 to 100
 * @param {(() => number)|null} options.roomPosition where the room is in it, in
 *   seconds; null in a preview, which follows no room
 * @param {boolean} options.isNew nobody has played it in this room yet: it
 *   starts at its beginning, and the room's clock with it
 * @param {(playing: { duration: number, position: number }) => void} options.onPlays
 *   said at its start, and again after `tell()`
 * @param {(errorCode: number) => void} options.onProblem
 * @param {(plays: boolean) => void} options.onViewer somebody started or
 *   stopped it in the player itself
 * @param {(isMuted: boolean) => void} options.onMuted it is not as loud as asked
 * @returns {{ frame, frameKey: string, autoplay: boolean, problem: 'gone'|'busy'|'failed'|null }}
 */
export function useTikTokPlayer({ ref, plays, isMuted, volume, roomPosition, isNew, onPlays, onProblem, onViewer, onMuted }) {
	const frame = useRef(null);
	const [tries, setTries] = useState(0);
	const [problem, setProblem] = useState(null);
	// It loads with a start of its own, or still, in a room that is paused. That
	// one loads again for its first start.
	const [autoplay, setAutoplay] = useState(plays);
	if (plays && !autoplay) setAutoplay(true);
	const frameKey = `${tries} ${autoplay}`;

	// What the player in the frame has said last, and was told.
	const said = useRef({});
	const latest = useLatestRef({ plays, autoplay, isMuted, volume, roomPosition, isNew, onPlays, onProblem, onViewer, onMuted });

	const say = useCallback((type, value) => tellTikTok(frame.current, type, value), []);

	const jumpTo = useCallback((seconds) => {
		if (!said.current.isReady) return;
		said.current.jumpedAt = Date.now();
		said.current.position = seconds;
		say('seekTo', seconds);
	}, [say]);

	const soundAsAsked = useCallback(() => {
		said.current.soundAt = Date.now();
		if (latest.current.isMuted) {
			say('mute');
			return;
		}
		say('unMute');
		// Not in TikTok's documentation. Without it a TikTok would be as loud as
		// it gets beside a video that is turned down.
		say('setVolume', latest.current.volume);
	}, [say, latest]);

	// Where the room is by now, if it is too far away.
	const followRoom = useCallback(() => {
		const { position, duration } = said.current;
		const room = latest.current.roomPosition?.();
		if (room === undefined || (duration && room > duration - ENDING_S)) return;
		if (Math.abs(room - position) > AWAY_S) jumpTo(room);
	}, [jumpTo, latest]);

	const tell = useCallback(() => {
		const { isTold, duration, position } = said.current;
		if (isTold) latest.current.onPlays({ duration, position });
	}, [latest]);

	const fail = useCallback((errorCode) => {
		if (errorCode === TIKTOK_ERROR.TOO_MANY) restTiles();
		setProblem(errorCode === TIKTOK_ERROR.GONE ? 'gone' : errorCode === TIKTOK_ERROR.TOO_MANY ? 'busy' : 'failed');
		latest.current.onProblem(errorCode);
	}, [latest]);

	useImperativeHandle(ref, () => ({ seekTo: jumpTo, tell, isPlaying: () => said.current.state === PLAYING }), [jumpTo, tell]);

	useEffect(() => {
		const player = { isReady: false, state: null, position: 0, duration: 0, isTold: false, hasStarted: false, toldAt: 0, jumpedAt: 0, soundAt: 0 };
		said.current = player;
		let doubt;

		// Against the page's wish, and not as an answer to what it just said:
		// somebody pressed on the video itself.
		const viewerDid = (theyPlay) => {
			doubt = setTimeout(() => {
				// The browser stops a muted video in a hidden tab, and a phone
				// every video of an app that is left.
				if (!document.hidden) latest.current.onViewer(theyPlay);
			}, CERTAIN_MS);
		};

		const onMessage = (event) => {
			const message = tikTokSays(event, frame.current);
			if (!message) return;
			const { type, value } = message;
			if (type === 'onPlayerReady') {
				player.isReady = true;
				if (!latest.current.isNew) followRoom();
			} else if (type === 'onStateChange') {
				clearTimeout(doubt);
				player.state = value;
				if (value === PLAYING) {
					const startsByItself = !player.hasStarted && latest.current.autoplay;
					// It always starts muted, and hears no wish for sound before.
					if (!player.hasStarted) {
						player.hasStarted = true;
						soundAsAsked();
					}
					if (latest.current.plays) return;
					// Paused while it still loaded.
					if (startsByItself || Date.now() - player.toldAt < ANSWER_MS) say('pause');
					else viewerDid(true);
				} else if (value === PAUSED) {
					player.toldAt = 0; // That was the answer: a start from here on is somebody's press.
					if (!latest.current.plays) return;
					// The browser lets a page have no sound that nobody has
					// pressed on yet, and stops the video for the try.
					if (!latest.current.isMuted && Date.now() - player.soundAt < CERTAIN_MS) {
						say('mute');
						say('play');
						latest.current.onMuted(true);
					} else viewerDid(false);
				}
			} else if (type === 'onCurrentTime') {
				player.position = value.currentTime;
				player.duration = value.duration;
				if (player.state !== PLAYING) return;
				if (!player.isTold && player.duration > 0) {
					player.isTold = true;
					player.jumpedAt = Date.now();
					tell();
				} else if (latest.current.plays && Date.now() - player.jumpedAt > SETTLES_MS) followRoom();
			} else if (type === 'onMute') {
				if (player.hasStarted && Date.now() - player.soundAt > ANSWER_MS) latest.current.onMuted(value);
			} else if (type === 'onPlayerError') {
				if (value?.errorCode === TIKTOK_ERROR.NO_AUTOPLAY) player.waitsForPress = true;
				else fail(value?.errorCode);
			}
		};
		window.addEventListener('message', onMessage);
		return () => {
			window.removeEventListener('message', onMessage);
			clearTimeout(doubt);
		};
	}, [frameKey, fail, followRoom, latest, say, soundAsAsked, tell]);

	useEffect(() => {
		const player = said.current;
		if (!player.isReady) return;
		if (plays) {
			followRoom();
			say('play');
			return;
		}
		// It may still start, as an answer to what it was told before.
		if (player.state !== PAUSED) player.toldAt = Date.now();
		say('pause');
	}, [plays, followRoom, say]);

	useEffect(() => {
		if (said.current.hasStarted) soundAsAsked();
	}, [isMuted, volume, soundAsAsked]);

	// A video that the browser stopped while the page was hidden goes on.
	useEffect(() => {
		if (!plays) return undefined;
		const onVisible = () => {
			if (!document.hidden && said.current.state === PAUSED) say('play');
		};
		document.addEventListener('visibilitychange', onVisible);
		return () => document.removeEventListener('visibilitychange', onVisible);
	}, [plays, say]);

	// Nothing comes from a frame that an ad blocker or a country keeps empty.
	useEffect(() => {
		if (!plays || problem) return undefined;
		let since = Date.now();
		const timer = setInterval(() => {
			const { state, waitsForPress } = said.current;
			if (document.hidden || waitsForPress || state === PLAYING || state === ENDED) since = Date.now();
			else if (Date.now() - since > STARTS_WITHIN_MS) fail(TIKTOK_ERROR.PLAYBACK);
		}, 1000);
		return () => clearInterval(timer);
	}, [plays, problem, frameKey, fail]);

	useEffect(() => {
		if (!problem || problem === 'gone' || !plays || tries >= TRIES) return undefined;
		const again = setTimeout(() => {
			setProblem(null);
			setTries(tries + 1);
		}, AGAIN_AFTER_MS);
		return () => clearTimeout(again);
	}, [problem, plays, tries]);

	return { frame, frameKey, autoplay, problem };
}
