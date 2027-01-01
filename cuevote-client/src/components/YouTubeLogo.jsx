// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
//
// YouTube's own "Developed with YouTube" logo, as YouTube's Branding
// Guidelines ask for on every page that shows content from YouTube, next to
// that content. The picture is YouTube's file, byte for byte:
//   public/developed-with-youtube-sentence-case-light.png
//   from https://developers.google.com/static/youtube/images/developed-with-youtube-sentence-case-light.png
//   fetched 2027-01-01
// It is YouTube branding, used under the YouTube API Services Branding
// Guidelines, and not covered by this project's license (NOTICES.md).
//
// What the guidelines ask, and how this component keeps it:
// - The logo is a link to YouTube.
// - It is never changed: no color, no opacity, no filter, not mirrored in a
//   right-to-left language. The file is white, for dark backgrounds.
// - It stands on one solid color (the page's), whatever shines through the
//   bar it is in.
// - It is at least 20 px tall. The word "YouTube" alone is 20 px here, which
//   makes the whole logo 23.5 px: the safe reading of that rule.
// - Nothing comes close to it. The free room around it is part of this
//   component, so a neighbor cannot take it.
// - It is never the most prominent thing on a page, and never stands with the
//   name "CueVote": it belongs next to the videos, not next to the wordmark.
import React from 'react';
import PropTypes from 'prop-types';
import { Language } from '../contexts/LanguageContext';

// YouTube's file is 700 × 250 px, most of it empty. The logo covers the
// columns 104–599 and the rows 94–154; the word "YouTube" in it the rows
// 94–145. Everything below is measured in the height of that word (52 px in
// the file), which is this component's font size: one em.
const WORD = 52;
const em = (pixels) => `${(pixels / WORD).toFixed(4)}em`;
const FILE = { width: 700, height: 250 };
const MARK = { left: 104, top: 94, width: 496, height: 61 };
// The free room on every side. The guidelines ask for the size of the
// triangle in YouTube's icon, which this logo does not have; beside a word of
// this height the icon's triangle would be about half as tall as the word.
// 0.6 of the word's height is more than that.
const CLEAR = 0.6 * WORD;

/**
 * `size`: how tall the word "YouTube" is, in pixels. Never under 20.
 * `className` places the logo; it must not cut, cover or recolor it.
 */
export function YouTubeLogo({ size = 20, className = '' }) {
	const { t } = Language.useLanguage();
	return (
		<a
			href="https://www.youtube.com/"
			target="_blank"
			rel="noopener noreferrer"
			aria-label={t('attribution.youtube')}
			// The page's color lies right behind the logo; its free room shows
			// what it stands in, so its box has no edge of its own.
			className={`relative block flex-none select-none overflow-hidden bg-page bg-clip-content ${className}`}
			style={{
				fontSize: `${Math.max(20, size)}px`,
				width: em(MARK.width + 2 * CLEAR),
				height: em(MARK.height + 2 * CLEAR),
				padding: em(CLEAR),
			}}
		>
			<img
				src={`${import.meta.env.BASE_URL}developed-with-youtube-sentence-case-light.png`}
				alt=""
				draggable={false}
				className="absolute max-w-none"
				style={{
					left: em(CLEAR - MARK.left),
					top: em(CLEAR - MARK.top),
					width: em(FILE.width),
					height: em(FILE.height),
				}}
			/>
		</a>
	);
}

YouTubeLogo.propTypes = {
	size: PropTypes.number,
	className: PropTypes.string,
};

/**
 * A slim bar with the logo at its end, for a view that has no header: cinema
 * mode and a TV. It has the page's color and its own height, so the video
 * stands under it and nothing lies over the player. `children` is what the
 * bar says at its start. Beside a phone's camera (landscape) it keeps clear
 * of it.
 */
export function YouTubeLogoBar({ children, className = '' }) {
	return (
		<div className={`flex items-start justify-between gap-x-3 bg-page pe-[max(0.75rem,var(--sar))] ps-[var(--sal)] pt-[env(safe-area-inset-top,0px)] ${className}`}>
			<div className="min-w-0 flex-1">{children}</div>
			<YouTubeLogo />
		</div>
	);
}

YouTubeLogoBar.propTypes = {
	children: PropTypes.node,
	className: PropTypes.string,
};
