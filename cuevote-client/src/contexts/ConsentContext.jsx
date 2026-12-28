// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import React, { useContext, useState, useEffect, useRef } from 'react';
import { ConsentContext } from './ConsentContextValue.js';
import { AGREEMENT, APPLE_CONSENT, YOUTUBE_CONSENT, forgetWithdrawn, isOnRecord, isWithdrawal, justWithdrawn, knowsOlderTexts, putOnRecord, withdrawConsent } from '../utils/consent';

// "Not now" on the card of the start page: it stays away until the tab closes.
const LATER = 'cuevote_consent_later';

// Single export with inline functions so bundler cannot reorder and cause TDZ.
export const Consent = {
	ConsentProvider({ children }) {
		const [hasConsent, setHasConsent] = useState(() => isOnRecord(YOUTUBE_CONSENT));
		// The terms and the privacy policy: apart from the consent, which is not
		// needed everywhere to take part (App.jsx).
		const [hasAgreed, setHasAgreed] = useState(() => isOnRecord(AGREEMENT));
		const [knewOlderTexts] = useState(knowsOlderTexts);
		const isReturning = knewOlderTexts && !hasAgreed;
		// Withdrawn a moment ago: the start page says so, and does not ask anew
		// on its own (signing in and a channel still do).
		const [withdrawn, setWithdrawn] = useState(justWithdrawn);
		const asksOnItsOwn = useRef(!withdrawn && !sessionStorage.getItem(LATER));
		useEffect(forgetWithdrawn, []);
		const closeWithdrawn = () => setWithdrawn(false);
		useEffect(() => {
			const onStorage = (event) => { if (isWithdrawal(event)) window.location.reload(); };
			window.addEventListener('storage', onStorage);
			return () => window.removeEventListener('storage', onStorage);
		}, []);
		const [showBanner, setShowBanner] = useState(false);
		useEffect(() => {
			if (!hasConsent && asksOnItsOwn.current) {
				const timer = setTimeout(() => setShowBanner(true), 1000);
				return () => clearTimeout(timer);
			}
		}, [hasConsent]);
		const agree = () => {
			putOnRecord(AGREEMENT);
			setHasAgreed(true);
		};
		// Every card that asks for it says next to its button what else a press
		// on it means: agreeing to the terms and the privacy policy.
		const giveConsent = () => {
			agree();
			putOnRecord(YOUTUBE_CONSENT);
			setHasConsent(true);
			setShowBanner(false);
		};
		// Asked for by a click (the sign-in button): shown in a room as well.
		const [consentRequested, setConsentRequested] = useState(false);
		const askForConsent = () => {
			setConsentRequested(true);
			setShowBanner(true);
		};
		const postponeConsent = () => {
			sessionStorage.setItem(LATER, '1');
			setShowBanner(false);
			setConsentRequested(false);
		};
		// Apple Music channels load cover art and, for the host, MusicKit from
		// Apple. Their own consent: agreeing to YouTube and Google says nothing
		// about Apple, and agreeing in an Apple channel nothing about YouTube.
		const [hasAppleConsent, setHasAppleConsent] = useState(() => isOnRecord(APPLE_CONSENT));
		const giveAppleConsent = () => {
			putOnRecord(APPLE_CONSENT);
			setHasAppleConsent(true);
		};
		return (
			<ConsentContext.Provider value={{ hasConsent, hasAgreed, isReturning, agree, showBanner, giveConsent, askForConsent, postponeConsent, consentRequested, setShowBanner, hasAppleConsent, giveAppleConsent, withdrawConsent, withdrawn, closeWithdrawn }}>
				{children}
			</ConsentContext.Provider>
		);
	},
	useConsent() {
		return useContext(ConsentContext);
	},
};
