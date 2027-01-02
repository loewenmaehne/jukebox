// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import React, { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { Consent } from '../contexts/ConsentContext';
import { LIGHT_RING } from './ConsentParts';
import { useTooSoon } from '../hooks/useTooSoon';
import { isCovered, isFocusNowhere } from '../utils/arrowFocus';
import { deviceDetection } from '../utils/deviceDetection';

// In the place of a player that may not load yet: what it means to load it,
// and the button that lets it. Whoever sees it has agreed to the terms when
// they joined, so the button asks for this one service alone. To people who
// have agreed to nothing the place stays empty.
//
// The note never leaves its place: higher than the place, it scrolls there,
// from its top. How it is set in a low place: index.css (.cv-place).
export function ConsentPlace({ title, accept, onAccept, children }) {
	const { hasAgreed } = Consent.useConsent();
	const button = useRef(null);
	const place = useRef(null);
	const isTooSoon = useTooSoon({ button, place });

	// A TV remote: with the focus nowhere, an arrow key leads to the button
	// and does not press it. The button never takes the focus by itself: the
	// press that joined the channel must not load anything as well. Left is the
	// remote's way back (RoomBody.jsx). Under a dialog or a page that lies
	// over the room, the button is out of reach.
	useEffect(() => {
		if (!hasAgreed || !deviceDetection.isTV()) return undefined;
		const onKey = (event) => {
			if (!['ArrowUp', 'ArrowDown', 'ArrowRight'].includes(event.key) || event.defaultPrevented) return;
			if (!isFocusNowhere() || !button.current?.offsetWidth || isCovered(button.current)) return;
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
						<h3 dir="auto" className="text-base font-semibold leading-snug text-ink">{title}</h3>
						{children}
					</div>
					<button ref={button} type="button" onClick={(event) => isTooSoon(event) || onAccept()} className={`cv-btn cv-btn-accent cv-hit font-semibold ${LIGHT_RING}`}>
						{accept}
					</button>
				</div>
			</div>
		</div>
	);
}

ConsentPlace.propTypes = {
	title: PropTypes.string.isRequired,
	accept: PropTypes.string.isRequired,
	onAccept: PropTypes.func.isRequired,
	children: PropTypes.node,
};
