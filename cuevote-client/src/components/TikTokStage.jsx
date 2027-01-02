// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { ExternalLink, VideoOff } from 'lucide-react';
import { Language } from '../contexts/LanguageContext';
import { Consent } from '../contexts/ConsentContext';
import { ConsentPlace } from './ConsentPlace';
import { TikTokDetails } from './ConsentParts';
import { useTikTokPlayer } from '../hooks/useTikTokPlayer';
import { deviceDetection } from '../utils/deviceDetection';
import { parseTrackKey, tikTokUrl } from '../utils/trackKeys';
import { tikTokPlayerSrc } from '../utils/tikTokPlayer';

const PROBLEMS = { gone: 'tikTok.onlyThere', busy: 'tikTok.busy', failed: 'tikTok.failed' };

/**
 * A TikTok in the place of the channel's player. TikTok's player fills it and
 * sets the upright video in its middle. Nothing lies over it: TikTok asks for
 * cookies in there, and only the visitor may answer. `isSeen`: nothing hides
 * the stage. For the rest of the options see useTikTokPlayer.
 */
export function TikTokStage({ track, ...options }) {
	const { t } = Language.useLanguage();
	const { hasTikTokConsent, giveTikTokConsent } = Consent.useConsent();
	if (hasTikTokConsent) return <TikTokPlayer track={track} {...options} />;
	return (
		<ConsentPlace title={t('tikTok.loadTitle')} accept={t('tikTok.load')} onAccept={giveTikTokConsent}>
			<TikTokDetails />
		</ConsentPlace>
	);
}

TikTokStage.propTypes = {
	track: PropTypes.object.isRequired,
	isSeen: PropTypes.bool.isRequired,
};

function TikTokPlayer({ track, ref, isSeen, ...options }) {
	const { t } = Language.useLanguage();
	const { tikTokAnswered, noteTikTokAnswer } = Consent.useConsent();
	const { frame, frameKey, autoplay, problem } = useTikTokPlayer({ ref, ...options });
	// TikTok counts how often a website loads its player. So it loads for a
	// video once somebody can see it, and then stays.
	const [loads, setLoads] = useState(isSeen);
	if (isSeen && !loads) setLoads(true);

	// A press inside the frame takes the focus there. That is all a page sees
	// of it: most likely the answer to TikTok's question about cookies, which
	// covers half the video until then.
	useEffect(() => {
		if (tikTokAnswered) return undefined;
		const onBlur = () => setTimeout(() => {
			if (frame.current && document.activeElement === frame.current) noteTikTokAnswer();
		}, 0);
		window.addEventListener('blur', onBlur);
		return () => window.removeEventListener('blur', onBlur);
	}, [tikTokAnswered, noteTikTokAnswer, frame]);

	if (problem) {
		return (
			<div role="status" className="flex h-full w-full flex-col items-center justify-center gap-3 bg-card p-6 text-center">
				{/* Set as a video from YouTube that cannot play (PrelistenOverlay). */}
				<VideoOff size={24} className="text-ink-2" aria-hidden="true" />
				<p className="max-w-sm text-balance text-[15px] font-medium leading-snug text-ink">{t(PROBLEMS[problem])}</p>
				{/* A TV has no browser that could open it. */}
				{!deviceDetection.isTV() && (
					<a href={tikTokUrl(track)} target="_blank" rel="noopener noreferrer" className="cv-btn cv-btn-quiet cv-hit mt-1">
						{t('tikTok.watch')}
						<ExternalLink size={16} className="text-ink-2" aria-hidden="true" />
					</a>
				)}
			</div>
		);
	}

	if (!loads) return null;

	return (
		<iframe
			key={frameKey}
			ref={frame}
			src={tikTokPlayerSrc(parseTrackKey(track.videoId).id, { plays: autoplay })}
			title={track.title === 'TikTok' ? 'TikTok' : `TikTok ${track.title}`}
			allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
			// TikTok wants to know which website shows its player, and no more.
			referrerPolicy="origin"
			// In our app on a TV the arrow keys get into the frame and find no way
			// out. The browser of a TV has a pointer, and TikTok a question there.
			inert={deviceDetection.isTV() && deviceDetection.isNativeApp()}
			// Hidden while something lies over it, as YouTube's (index.css).
			className="cv-player block h-full w-full border-0 bg-black"
		/>
	);
}

TikTokPlayer.propTypes = {
	track: PropTypes.object.isRequired,
	ref: PropTypes.object,
	isSeen: PropTypes.bool.isRequired,
};
