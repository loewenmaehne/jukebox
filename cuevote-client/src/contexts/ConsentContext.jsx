// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import React, { useContext, useState, useEffect, useRef } from 'react';
import { ConsentContext } from './ConsentContextValue.js';
import { APPLE_CONSENT, YOUTUBE_CONSENT, forgetWithdrawn, isWithdrawal, justWithdrawn, withdrawConsent } from '../utils/consent';

// Single export with inline functions so bundler cannot reorder and cause TDZ.
export const Consent = {
	ConsentProvider({ children }) {
		const [hasConsent, setHasConsent] = useState(() => {
			return localStorage.getItem(YOUTUBE_CONSENT) === "true";
		});
		// Withdrawn a moment ago: the start page says so, and does not ask anew
		// on its own (signing in and a channel still do).
		const [withdrawn, setWithdrawn] = useState(justWithdrawn);
		const asksOnItsOwn = useRef(!withdrawn);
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
		const giveConsent = () => {
			localStorage.setItem(YOUTUBE_CONSENT, "true");
			setHasConsent(true);
			setShowBanner(false);
		};
		// Asked for by a click (the sign-in button): shown in a room as well.
		const [consentRequested, setConsentRequested] = useState(false);
		const askForConsent = () => {
			setConsentRequested(true);
			setShowBanner(true);
		};
		// Apple Music channels load cover art and, for the host, MusicKit from
		// Apple. Their own consent: agreeing to YouTube and Google says nothing
		// about Apple, and agreeing in an Apple channel nothing about YouTube.
		const [hasAppleConsent, setHasAppleConsent] = useState(() => {
			return localStorage.getItem(APPLE_CONSENT) === "true";
		});
		const giveAppleConsent = () => {
			localStorage.setItem(APPLE_CONSENT, "true");
			setHasAppleConsent(true);
		};
		return (
			<ConsentContext.Provider value={{ hasConsent, showBanner, giveConsent, askForConsent, consentRequested, setShowBanner, hasAppleConsent, giveAppleConsent, withdrawConsent, withdrawn, closeWithdrawn }}>
				{children}
			</ConsentContext.Provider>
		);
	},
	useConsent() {
		return useContext(ConsentContext);
	},
};
