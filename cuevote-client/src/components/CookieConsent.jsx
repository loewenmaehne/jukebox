// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import React, { useState } from "react";
import PropTypes from "prop-types";
import { Cookie } from "lucide-react";
import { Language } from "../contexts/LanguageContext";
import { useLocation } from "react-router-dom";
import { AgreeLine, YouTubeBox } from "./ConsentParts";

// In a room only when asked for by a sign-in button (`forSignIn`): an Apple
// channel has no welcome screen that asks for it.
export function CookieConsent({ onAccept, onLater, forSignIn = false }) {
	const { t } = Language.useLanguage();
	const location = useLocation();
	const [allowed, setAllowed] = useState(false);

	if (location.pathname.startsWith("/room/") && !forSignIn) return null;

	// Saying no is as easy as saying yes: one press, right beside it.
	return (
		<div className="fixed bottom-0 left-0 right-0 z-[100] animate-in slide-in-from-bottom-4 fade-in duration-300 md:bottom-4 md:left-auto md:right-6 md:w-[400px]">
			<div className="rounded-t-2xl border border-line bg-card p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] shadow-2xl shadow-black/50 md:rounded-2xl md:p-5">
				<div className="flex items-start gap-3">
					<Cookie size={22} strokeWidth={1.75} className="mt-0.5 flex-none text-accent" aria-hidden="true" />
					<div className="min-w-0 flex-1 space-y-3">
						<h3 className="text-base font-semibold text-ink">{t(forSignIn ? 'header.signIn' : 'cookie.title')}</h3>
						{/* Whoever signs in is named to the others in a channel. */}
						{forSignIn && <p className="text-sm leading-relaxed text-ink-2">{t('cookie.signInName')}</p>}
						<YouTubeBox checked={allowed} onChange={setAllowed} />
						<AgreeLine words="accept" />
						<div className="flex gap-2">
							<button type="button" onClick={onLater} className="cv-btn cv-btn-quiet h-11 flex-1">
								{t('cookie.later')}
							</button>
							<button type="button" onClick={onAccept} disabled={!allowed} className="cv-btn cv-btn-accent h-11 flex-1 font-semibold">
								{t('cookie.accept')}
							</button>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}

CookieConsent.propTypes = {
	onAccept: PropTypes.func.isRequired,
	onLater: PropTypes.func.isRequired,
	forSignIn: PropTypes.bool,
};
