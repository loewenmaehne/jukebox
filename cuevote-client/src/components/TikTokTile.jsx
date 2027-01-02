// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Play } from 'lucide-react';
import { Consent } from '../contexts/ConsentContext';
import { parseTrackKey } from '../utils/trackKeys';
import { TIKTOK_ERROR, tikTokPlayerSrc, tikTokSays } from '../utils/tikTokPlayer';
import { askForTile, dropTile, restTiles, tileLoaded } from '../utils/tikTokTiles';

// A place of our own for a TikTok. The hairline keeps its shape in a row that
// takes the same color under the pointer or while it is open.
const PLACE = 'rounded-lg bg-raised ring-1 ring-inset ring-line';

/**
 * Holds the place of a picture: TikTok gives none of a video. `className` sets
 * the width a still from YouTube has there (VideoStill.jsx), and the sign
 * stands in its middle: a square, as a cover that is missing, no higher than
 * the row is anyway. Not the shape of a still, which a play sign turns into the
 * look of YouTube's logo.
 */
export function TikTokSign({ className = '' }) {
	return (
		<span className={`flex flex-none justify-center ${className}`} aria-hidden="true">
			<span className={`flex h-11 w-11 items-center justify-center ${PLACE}`}>
				<Play size={18} className="text-ink-2" />
			</span>
		</span>
	);
}

TikTokSign.propTypes = {
	className: PropTypes.string,
};

/**
 * The same sign where a still from YouTube fills a frame (a card of the
 * lobby): the frame keeps a still's shape, so that the card does not change
 * its size when the channel goes from a video to a TikTok, and the sign is
 * upright in its middle, as a TikTok is on the stage.
 */
export function TikTokFrame({ className = '' }) {
	return (
		<span className={`flex aspect-video items-center justify-center bg-page bg-[radial-gradient(45%_80%_at_50%_50%,rgb(249_115_22/0.18),transparent_75%)] ${className}`} aria-hidden="true">
			<span className={`flex aspect-[9/16] h-[76%] items-center justify-center ${PLACE}`}>
				<Play size={18} className="text-ink-2" />
			</span>
		</span>
	);
}

TikTokFrame.propTypes = {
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
	// TikTok's page is there. Until then the play sign holds the place, and the
	// tile comes in softly: in a long list they come one after another.
	const [isThere, setIsThere] = useState(false);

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
			setIsThere(false);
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
			setIsThere(false);
		};
		window.addEventListener('message', onMessage);
		return () => window.removeEventListener('message', onMessage);
	}, [loads, onGone]);

	return (
		<span ref={box} className={`relative flex h-[5.375rem] w-12 flex-none items-center justify-center overflow-hidden ${PLACE}`} aria-hidden="true">
			{/* Under the player, never over it. */}
			<Play size={18} className={`text-ink-2 transition-opacity duration-200 motion-reduce:transition-none ${isThere ? 'opacity-0' : ''}`} />
			{loads && (
				// 240 px wide, TikTok's player has its usual layout. In rem, so that
				// it grows with the row around it.
				<iframe
					ref={frame}
					src={tikTokPlayerSrc(parseTrackKey(videoId).id)}
					title="TikTok"
					tabIndex={-1}
					referrerPolicy="origin"
					onLoad={() => {
						tileLoaded(tile.current);
						setIsThere(true);
					}}
					className={`pointer-events-none absolute left-0 top-0 h-[26.875rem] w-[15rem] max-w-none origin-top-left scale-[0.2] border-0 transition-opacity duration-200 motion-reduce:transition-none ${isThere ? '' : 'opacity-0'}`}
				/>
			)}
		</span>
	);
}

TikTokTile.propTypes = {
	videoId: PropTypes.string.isRequired,
	onGone: PropTypes.func,
};
