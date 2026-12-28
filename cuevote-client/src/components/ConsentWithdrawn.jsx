// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Cookie, X } from "lucide-react";
import { Language } from "../contexts/LanguageContext";

// The start page says once that the consent is withdrawn, and what that means
// on this device. One of the family of CookieConsent.jsx, at its place and in
// its frame, but it asks for nothing: no orange, and a small cross to close
// it. The lobby shows it only while the consent card is closed.
//
// A screen reader reads it out: its frame is a live region, and a live region
// reads only what comes into it after it is in the page. So the frame is
// there first and the card follows a moment later.
//
// The page ends with a footer. The card says how much of the lower edge it
// covers (--consent-note-h), and the lobby keeps that much room below the
// footer, so that it can be scrolled clear of the card.
export function ConsentWithdrawn({ appleHost = false, marked = false, onReach, onClose }) {
	const { t } = Language.useLanguage();
	const frame = useRef(null);
	const [shown, setShown] = useState(false);

	useEffect(() => {
		const timer = setTimeout(() => setShown(true), 300);
		return () => clearTimeout(timer);
	}, []);

	useLayoutEffect(() => {
		const element = frame.current;
		if (!shown || !element) return undefined;
		const root = document.documentElement;
		// The frame, not the card: the card moves while it comes in.
		const publish = () => root.style.setProperty('--consent-note-h', `${Math.round(window.innerHeight - element.getBoundingClientRect().top)}px`);
		publish();
		const observer = new ResizeObserver(publish);
		observer.observe(element);
		window.addEventListener('resize', publish);
		return () => {
			observer.disconnect();
			window.removeEventListener('resize', publish);
			root.style.removeProperty('--consent-note-h');
		};
	}, [shown]);

	return (
		// Under the dialogs (z-50): the create dialog is never covered by it.
		<div ref={frame} role="status" className="fixed bottom-0 left-0 right-0 z-40 md:bottom-4 md:left-auto md:right-6 md:w-[400px]">
			{shown && (
				// Never higher than 70 % of the screen, so the head of the page
				// stays free. Very large text scrolls in its own column and the
				// cross stays where it is. The lower padding is the column's:
				// text that goes on is cut by the edge of the card, not above it.
				<div className="flex max-h-[70dvh] items-start gap-3 rounded-t-2xl border border-line bg-card p-4 pb-0 shadow-2xl shadow-black/50 animate-in fade-in slide-in-from-bottom-4 duration-300 motion-reduce:slide-in-from-bottom-0 md:rounded-2xl md:p-5 md:pb-0">
					<Cookie size={22} strokeWidth={1.75} className="mt-0.5 flex-none text-ink-2" aria-hidden="true" />
					<div className="min-w-0 flex-1 self-stretch overflow-y-auto overscroll-contain break-words pb-[calc(1rem+env(safe-area-inset-bottom,0px))] md:pb-5">
						<h3 dir="auto" className="text-base font-semibold text-ink">{t('cookie.withdrawnTitle')}</h3>
						<p dir="auto" className="mt-1 text-sm leading-relaxed text-ink-2">{t('cookie.withdrawnBody')}</p>
						{appleHost && <p dir="auto" className="mt-2 text-sm leading-relaxed text-ink-2">{t('cookie.withdrawnAppleHost')}</p>}
					</div>
					<button
						type="button"
						onClick={onClose}
						onFocus={onReach}
						aria-label={t('header.close')}
						className={`cv-hit -mr-1.5 -mt-1.5 flex h-8 w-8 flex-none items-center justify-center rounded-lg transition-colors duration-150 hover:bg-raised hover:text-ink active:bg-raised active:text-ink ${marked ? "bg-raised text-ink ring-2 ring-accent" : "text-ink-2"}`}
					>
						<X size={16} aria-hidden="true" />
					</button>
				</div>
			)}
		</div>
	);
}

ConsentWithdrawn.propTypes = {
	appleHost: PropTypes.bool,
	marked: PropTypes.bool,
	onReach: PropTypes.func,
	onClose: PropTypes.func.isRequired,
};
