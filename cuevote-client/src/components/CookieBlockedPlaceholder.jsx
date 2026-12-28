// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import React, { useEffect, useRef } from 'react';
import { Language } from '../contexts/LanguageContext';
import { Consent } from '../contexts/ConsentContext';
import { LIGHT_RING, YouTubeDetails } from './ConsentParts';
import { useTooSoon } from '../hooks/useTooSoon';
import { deviceDetection } from '../utils/deviceDetection';

// In the place of the player, for someone who takes part without YouTube: in
// the room itself, and where a preview would play. They have agreed to the
// terms when they joined, so the button asks for YouTube alone. An Apple Music
// channel shows this place for a moment while it opens, to people who have
// agreed to nothing: it stays empty.
//
// The note never leaves its place: higher than the place, it scrolls there,
// from its top. How it is set in a low place: index.css (.cv-place).
export function CookieBlockedPlaceholder() {
	const { t } = Language.useLanguage();
	const { hasAgreed, giveConsent } = Consent.useConsent();
	const button = useRef(null);
	const place = useRef(null);
	const isTooSoon = useTooSoon({ button, place });

	// A TV remote: with the focus nowhere, an arrow key leads to the button
	// and does not press it. The button never takes the focus by itself: the
	// press that joined the channel must not load YouTube as well. Left is the
	// remote's way back (RoomBody.jsx). Under a dialog or a page that lies
	// over the room, the button is out of reach.
	useEffect(() => {
		if (!hasAgreed || !deviceDetection.isTV()) return undefined;
		const onKey = (event) => {
			if (!['ArrowUp', 'ArrowDown', 'ArrowRight'].includes(event.key) || event.defaultPrevented) return;
			if (document.activeElement && document.activeElement !== document.body) return;
			const box = button.current?.getBoundingClientRect();
			if (!box?.width) return;
			const onTop = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
			if (!button.current.contains(onTop)) return;
			event.preventDefault();
			button.current.focus();
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [hasAgreed]);

	if (!hasAgreed) return null;

	return (
		<div ref={place} className="cv-place h-full w-full overflow-y-auto overscroll-contain bg-black">
			<div className="cv-place-pad">
				<div className="cv-place-note">
					<div className="cv-place-text">
						<h3 dir="auto" className="text-base font-semibold leading-snug text-ink">{t('cookie.title')}</h3>
						<YouTubeDetails />
					</div>
					<button ref={button} type="button" onClick={(event) => isTooSoon(event) || giveConsent()} className={`cv-btn cv-btn-accent cv-hit font-semibold ${LIGHT_RING}`}>
						{t('cookie.load')}
					</button>
				</div>
			</div>
		</div>
	);
}
