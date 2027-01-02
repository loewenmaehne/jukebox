// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
// DEV-ONLY: a stand-in for TikTok's player in /__room-preview, so that nothing
// is loaded from TikTok. A frame that would load the player gets a page of this
// file instead, which answers as the real one does (measured, January 2027): it
// starts muted, hears no wish for sound before its first start, never starts
// from outside once it was loaded still, and says "paused" right before its end.
import { TIKTOK_ERROR, TIKTOK_ORIGIN } from '../utils/tikTokPlayer';

// Not the numbers of real videos. The last three digits say what happens.
const id = (number) => `7${String(number).padStart(18, '0')}`;
export const TIKTOKS = [
	{ id: id(1), name: '@pfannkuchenpilot', length: 34 },
	{ id: id(2), name: '@konfettikatze', length: 12 },
	{ id: id(3), name: '@konfettikatze', length: 21 },
	{ id: id(4), name: '@die.wg.von.nebenan', length: 10 },
	{ id: id(5), name: 'TikTok', length: 15 },
	{ id: id(6), name: '@abcdefghijklmnopqrstuvwx', length: 600 },
];
// Videos that may be shown outside TikTok, for ?tiktok=real.
export const REAL_TIKTOKS = [
	{ id: '6718335390845095173', name: '@scout2015' }, { id: '7696944558126517526', name: '@hepimilmeno' },
	{ id: '7682741247680843016', name: 'TikTok' }, { id: '7631021404871347474', name: 'TikTok' },
];

const COLORS = [['#2563eb', '#fbbf24'], ['#f472b6', '#fef3c7'], ['#0d9488', '#1f2937'], ['#eab308', '#1c1917'], ['#7c3aed', '#f9a8d4'], ['#ef4444', '#111827']];

// Runs in the frame.
function player({ number, name, length, starts, asks, error, speechless }) {
	const say = (type, value) => window.parent.postMessage({ 'x-tiktok-player': true, type, value }, '*');
	const $ = (selector) => document.querySelector(selector);
	let state = -1;
	let time = 0;
	let muted = true;
	let volume = 100;
	const clock = (seconds) => `00:${String(Math.floor(seconds)).padStart(2, '0')}`;
	const show = () => {
		$('#time').textContent = `${clock(time)}/${clock(length)}`;
		$('#sound').textContent = muted ? 'muted' : `sound ${volume}`;
		$('#play').hidden = state === 1;
	};
	const become = (next) => {
		state = next;
		show();
		say('onStateChange', next);
	};
	$('#name').textContent = name;
	document.body.style.setProperty('--a', number[0]);
	document.body.style.setProperty('--b', number[1]);
	$('#ask').hidden = !asks;
	$('#ask button').onclick = () => { $('#ask').hidden = true; };
	show();
	if (speechless) return;
	if (error) {
		setTimeout(() => say('onPlayerError', { errorCode: error, errorType: 'STAND_IN' }), 400);
		return;
	}
	$('#video').onclick = () => become(state === 1 ? 2 : 1);
	if (!starts) return;
	window.addEventListener('message', ({ data }) => {
		if (!data?.['x-tiktok-player']) return;
		const { type, value } = data;
		if (type === 'play' && state !== 1) become(1);
		if (type === 'pause' && state === 1) become(2);
		if (type === 'seekTo') time = value;
		if (type === 'setVolume') volume = value;
		if ((type === 'mute' || type === 'unMute') && state !== -1) {
			muted = type === 'mute';
			say('onMute', muted);
		}
		show();
	});
	setTimeout(() => {
		say('onPlayerReady');
		setTimeout(() => become(1), 200);
	}, 300);
	setInterval(() => {
		if (state !== 1) return;
		time = Math.min(length, time + 0.5);
		show();
		say('onCurrentTime', { currentTime: time, duration: length });
		if (time < length) return;
		become(2);
		become(0);
		setTimeout(() => {
			time = 0;
			become(1);
		}, 1000);
	}, 500);
}

const page = (options) => `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}[hidden]{display:none!important}
body{height:100vh;overflow:hidden;background:#000;color:#fff;font:600 16px/1.3 system-ui,sans-serif;text-shadow:0 1px 2px #0008}
#back,#video{position:absolute;inset:0;background:radial-gradient(circle at 50% 38%,var(--b) 0 18%,transparent 19%),linear-gradient(160deg,var(--a),color-mix(in srgb,var(--a),#000 45%))}
#back{filter:blur(40px) brightness(.75);transform:scale(1.3)}
#video{margin:auto;aspect-ratio:9/16;height:100%;max-width:100%;inset:0;cursor:pointer}
.at{position:absolute;pointer-events:none}#name{left:16px;top:16px}#brand{right:16px;top:16px;font-weight:800}
#likes{right:16px;bottom:56px;text-align:center;font-size:12px}#time{left:16px;bottom:16px;font-weight:400}#sound{right:16px;bottom:16px;font-size:12px;font-weight:400}
#play{inset:0;margin:auto;width:64px;height:64px;border-radius:50%;background:#0008;display:grid;place-items:center;font-size:24px}
#ask{position:absolute;inset:auto 0 0;height:36%;min-height:190px;padding:20px;background:#fff;color:#111;text-shadow:none;font-weight:400}
#ask button{display:block;width:100%;margin-top:12px;padding:10px;border:1px solid #bbb;border-radius:6px;background:#fff;font:inherit}
</style><div id="back"></div><div id="video"></div><span id="name" class="at"></span><span id="brand" class="at">TikTok</span>
<span id="likes" class="at">♥<br>412</span><span id="time" class="at"></span><span id="sound" class="at"></span><span id="play" class="at">▶</span>
<div id="ask">Stand-in for TikTok’s question about cookies<button>Decline optional cookies</button></div>
<script>(${player})(${JSON.stringify(options)})</script>`;

/**
 * Puts the stand-in in place. `asks`: it asks for cookies. `fails`: what the
 * TikTok that plays does instead of playing: 'gone', 'busy' or 'silent'.
 */
export function standInForTikTok({ asks, fails }) {
	const isPlayer = (address) => String(address).startsWith(`${TIKTOK_ORIGIN}/player/v1/`);
	const set = HTMLIFrameElement.prototype.setAttribute;
	HTMLIFrameElement.prototype.setAttribute = function (name, value) {
		if (name !== 'src' || !isPlayer(value)) return set.call(this, name, value);
		const address = new URL(value);
		const index = Math.max(0, TIKTOKS.findIndex((one) => address.pathname.endsWith(one.id)));
		const starts = address.searchParams.get('autoplay') === '1';
		this.addEventListener('load', () => {
			const frame = this.contentWindow;
			const post = frame.postMessage.bind(frame);
			frame.postMessage = (message) => post(message, '*');
		});
		this.srcdoc = page({
			number: COLORS[index], ...TIKTOKS[index], starts, asks,
			error: !starts ? null : fails === 'gone' ? TIKTOK_ERROR.GONE : fails === 'busy' ? TIKTOK_ERROR.TOO_MANY : null,
			speechless: fails === 'silent',
		});
		return undefined;
	};
	// What the page above says seems to come from TikTok.
	window.addEventListener('message', (event) => {
		if (!event.isTrusted || !event.data?.['x-tiktok-player'] || event.source === window) return;
		event.stopImmediatePropagation();
		window.dispatchEvent(new MessageEvent('message', { data: event.data, origin: TIKTOK_ORIGIN, source: event.source }));
	}, true);
}
