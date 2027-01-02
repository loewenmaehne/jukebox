// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Play } from 'lucide-react';
import { Consent } from '../contexts/ConsentContext';
import { parseTrackKey } from '../utils/trackKeys';
import { TIKTOK_ERROR, tikTokPlayerSrc, tikTokSays } from '../utils/tikTokPlayer';
import { askForTile, dropTile, restTiles, tileLoaded } from '../utils/tikTokTiles';

/**
 * Holds the place of a picture: TikTok gives none of a video. `className` sets
 * the width, and the shape is that of a still from YouTube (VideoStill.jsx).
 */
export function TikTokSign({ className = '' }) {
	return (
		<span className={`flex aspect-video flex-none items-center justify-center rounded-lg bg-raised ${className}`} aria-hidden="true">
			<Play size={18} className="text-ink-2" />
		</span>
	);
}

TikTokSign.propTypes = {
	className: PropTypes.string,
};

/**
 * What a TikTok shows in the queue: TikTok's own player, still, a fifth of its
 * size. Only on a device where TikTok may load and has its answer about
 * cookies, and only once the row is in view (tikTokTiles.js says how many).
 * Else a play sign holds the place.
 *
 * The tile itself takes no press: whatever it lies in does.
 * `onGone`: TikTok does not let this one play outside TikTok.
 */
export function TikTokTile({ videoId, onGone }) {
	const { hasTikTokConsent, tikTokAnswered } = Consent.useConsent();
	const mayLoad = hasTikTokConsent && tikTokAnswered;
	const box = useRef(null);
	const frame = useRef(null);
	const tile = useRef(null);
	const [loads, setLoads] = useState(false);

	useEffect(() => {
		if (!mayLoad || !box.current) return undefined;
		const mine = () => setLoads(true);
		tile.current = mine;
		const observer = new IntersectionObserver(([entry]) => {
			if (entry.isIntersecting) askForTile(mine);
		});
		observer.observe(box.current);
		return () => {
			observer.disconnect();
			dropTile(mine);
			setLoads(false);
		};
	}, [mayLoad]);

	useEffect(() => {
		if (!loads) return undefined;
		const onMessage = (event) => {
			const message = tikTokSays(event, frame.current);
			if (message?.type !== 'onPlayerError') return;
			if (message.value?.errorCode === TIKTOK_ERROR.TOO_MANY) restTiles();
			if (message.value?.errorCode === TIKTOK_ERROR.GONE) onGone?.();
			dropTile(tile.current);
			setLoads(false);
		};
		window.addEventListener('message', onMessage);
		return () => window.removeEventListener('message', onMessage);
	}, [loads, onGone]);

	return (
		<span ref={box} className="relative flex h-[5.375rem] w-12 flex-none items-center justify-center overflow-hidden rounded-lg bg-raised" aria-hidden="true">
			{loads ? (
				// 240 px wide, TikTok's player has its usual layout. In rem, so that
				// it grows with the row around it.
				<iframe
					ref={frame}
					src={tikTokPlayerSrc(parseTrackKey(videoId).id)}
					title="TikTok"
					tabIndex={-1}
					referrerPolicy="origin"
					onLoad={() => tileLoaded(tile.current)}
					className="pointer-events-none absolute left-0 top-0 h-[26.875rem] w-[15rem] max-w-none origin-top-left scale-[0.2] border-0"
				/>
			) : (
				<Play size={18} className="text-ink-2" />
			)}
		</span>
	);
}

TikTokTile.propTypes = {
	videoId: PropTypes.string.isRequired,
	onGone: PropTypes.func,
};
