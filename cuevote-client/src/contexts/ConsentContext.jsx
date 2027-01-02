// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import React, { useCallback, useContext, useState, useEffect, useRef } from 'react';
import { ConsentContext } from './ConsentContextValue.js';
import { AGREEMENT, APPLE_CONSENT, TIKTOK_CONSENT, YOUTUBE_CONSENT, askLater, asksLater, forgetWithdrawn, hasAnsweredTikTok, isAnswer, isOnRecord, isWithdrawal, justWithdrawn, keepTikTokAnswer, knowsOlderTexts, putOnRecord, withdrawConsent } from '../utils/consent';
import { asksForCookies } from '../utils/tikTokPlayer';

// Single export with inline functions so bundler cannot reorder and cause TDZ.
export const Consent = {
	ConsentProvider({ children }) {
		const [hasConsent, setHasConsent] = useState(() => isOnRecord(YOUTUBE_CONSENT));
		// The terms and the privacy policy: apart from the consent, which is not
		// needed everywhere to take part (App.jsx).
		const [hasAgreed, setHasAgreed] = useState(() => isOnRecord(AGREEMENT));
		const [knewOlderTexts] = useState(knowsOlderTexts);
		const isReturning = knewOlderTexts && !hasAgreed;
		// Apple Music channels load cover art and, for the host, MusicKit from
		// Apple. Their own consent: agreeing to YouTube and Google says nothing
		// about Apple, and agreeing in an Apple channel nothing about YouTube.
		const [hasAppleConsent, setHasAppleConsent] = useState(() => isOnRecord(APPLE_CONSENT));
		const giveAppleConsent = () => {
			putOnRecord(APPLE_CONSENT);
			setHasAppleConsent(true);
		};
		// TikTok's player, in a YouTube channel that takes TikToks as well: a
		// consent of its own, for the same reason.
		const [hasTikTokConsent, setHasTikTokConsent] = useState(() => isOnRecord(TIKTOK_CONSENT));
		const giveTikTokConsent = () => {
			putOnRecord(TIKTOK_CONSENT);
			setHasTikTokConsent(true);
		};
		// Until somebody has answered TikTok's own question about cookies here, a
		// player as small as a picture in a list shows nothing but that question.
		const [tikTokAnswered, setTikTokAnswered] = useState(() => !asksForCookies() || hasAnsweredTikTok());
		const noteTikTokAnswer = useCallback(() => {
			keepTikTokAnswer();
			setTikTokAnswered(true);
		}, []);
		// Withdrawn a moment ago: the start page says so.
		const [withdrawn, setWithdrawn] = useState(justWithdrawn);
		useEffect(forgetWithdrawn, []);
		const closeWithdrawn = () => setWithdrawn(false);
		// The start page asks on its own, but not after a "Not now" or a
		// withdrawal (signing in and a channel still do).
		const [asksOnItsOwn, setAsksOnItsOwn] = useState(() => !asksLater());
		const [showBanner, setShowBanner] = useState(false);
		useEffect(() => {
			if (hasConsent || !asksOnItsOwn) return undefined;
			const timer = setTimeout(() => setShowBanner(true), 1000);
			return () => clearTimeout(timer);
		}, [hasConsent, asksOnItsOwn]);
		const stopAsking = useCallback(() => {
			askLater();
			setAsksOnItsOwn(false);
			setShowBanner(false);
		}, []);

		// Whose scripts this page has loaded. They stay in it until it goes, also
		// while the browser keeps it in memory for "Back".
		const loadedFor = useRef(new Set());
		useEffect(() => {
			if (hasConsent) loadedFor.current.add(YOUTUBE_CONSENT);
			if (hasAppleConsent) loadedFor.current.add(APPLE_CONSENT);
			if (hasTikTokConsent) loadedFor.current.add(TIKTOK_CONSENT);
		}, [hasConsent, hasAppleConsent, hasTikTokConsent]);
		// Nothing more loads from here on, also while the next page is on its way.
		const stopLoading = useCallback(() => {
			setHasConsent(false);
			setHasAppleConsent(false);
			setHasTikTokConsent(false);
			stopAsking();
		}, [stopAsking]);
		const withdraw = useCallback(() => {
			stopLoading();
			withdrawConsent();
		}, [stopLoading]);
		useEffect(() => {
			const loadAnew = () => {
				stopLoading();
				window.location.reload();
			};
			// Withdrawn in another tab, or before "Back" brought this page out of
			// the browser's memory just as it was left. A page that has loaded
			// nothing of theirs stays, with what somebody writes in it.
			// What was said in another tab holds for this browser: nobody is
			// asked twice.
			const takeOver = () => {
				if (isOnRecord(AGREEMENT)) setHasAgreed(true);
				if (isOnRecord(APPLE_CONSENT)) setHasAppleConsent(true);
				if (isOnRecord(TIKTOK_CONSENT)) setHasTikTokConsent(true);
				if (hasAnsweredTikTok()) setTikTokAnswered(true);
				if (!isOnRecord(YOUTUBE_CONSENT)) return;
				setHasConsent(true);
				setShowBanner(false);
			};
			const onStorage = (event) => {
				if (isAnswer(event)) takeOver();
				else if (isWithdrawal(event) && loadedFor.current.size > 0) loadAnew();
			};
			const onPageShow = ({ persisted }) => {
				if (!persisted) return;
				if ([...loadedFor.current].some((key) => !isOnRecord(key))) loadAnew();
				else takeOver();
			};
			window.addEventListener('storage', onStorage);
			window.addEventListener('pageshow', onPageShow);
			return () => {
				window.removeEventListener('storage', onStorage);
				window.removeEventListener('pageshow', onPageShow);
			};
		}, [stopLoading]);

		// When somebody last agreed on this page, null before that. An account
		// that signs in goes with an answer from just now, not with one of an
		// earlier visit (SafetyProvider).
		const [agreedAt, setAgreedAt] = useState(null);
		const agree = () => {
			putOnRecord(AGREEMENT);
			setHasAgreed(true);
			setAgreedAt(Date.now());
		};
		// A card that asks somebody who has not agreed yet says next to its
		// button what else a press on it means: agreeing to the terms and the
		// privacy policy.
		const giveConsent = () => {
			if (!hasAgreed) agree();
			putOnRecord(YOUTUBE_CONSENT);
			setHasConsent(true);
			setShowBanner(false);
		};
		// Asked for by a click on the sign-in button of this page: shown in a
		// room as well, but not on the page after it, which may ask by itself.
		const [requestedOn, setRequestedOn] = useState(null);
		const askForConsent = () => {
			setRequestedOn(window.location.pathname);
			setShowBanner(true);
		};
		const postponeConsent = () => {
			stopAsking();
			setRequestedOn(null);
		};
		// Of what the visitor has given: a host of an Apple Music channel needs no
		// consent there (RoomBody.jsx), and has none to withdraw.
		const canWithdraw = hasConsent || hasAppleConsent || hasTikTokConsent;
		// The card is open, or opens in a moment.
		const isAsking = showBanner || (!hasConsent && asksOnItsOwn);
		return (
			<ConsentContext.Provider value={{ hasConsent, hasAgreed, agreedAt, isReturning, agree, showBanner, isAsking, giveConsent, askForConsent, postponeConsent, requestedOn, setShowBanner, hasAppleConsent, giveAppleConsent, hasTikTokConsent, giveTikTokConsent, tikTokAnswered, noteTikTokAnswer, canWithdraw, withdrawConsent: withdraw, withdrawn, closeWithdrawn }}>
				{children}
			</ConsentContext.Provider>
		);
	},
	useConsent() {
		return useContext(ConsentContext);
	},
};
