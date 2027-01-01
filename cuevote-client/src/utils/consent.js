// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert

import { TEXTS_VERSION } from '../constants/legalDates';

// What the visitor has said on this device: that YouTube may load, on its own
// that Apple may, and that they agree to the terms and the privacy policy.
export const YOUTUBE_CONSENT = 'cuevote_cookie_consent';
export const APPLE_CONSENT = 'cuevote_apple_consent';
export const AGREEMENT = 'cuevote_agreement';
// For the start page, which says once that the consent is withdrawn.
const WITHDRAWN = 'cuevote_consent_withdrawn';
// "Not now" on the card of the start page: it stays away until the tab closes.
const LATER = 'cuevote_consent_later';
// Consents that were taken back here, until our server knows it.
const ENDED = 'cuevote_consent_ended';
// What this site stores itself. Everything else under its address comes from
// the scripts of YouTube, Google and Apple, such as the sign-in to Apple Music.
const OURS = /^cuevote_/;

// A full store takes nothing more. What the visitor has said still holds in
// this page then, and the next one asks again.
const keep = (store, key, value) => {
	try {
		store.setItem(key, value);
	} catch {
		/* full */
	}
};

const read = (key) => {
	try {
		return JSON.parse(localStorage.getItem(key));
	} catch {
		return null;
	}
};

// Under this random number our server keeps a proof of a consent
// (unprovenConsents). A browser makes none on a page without HTTPS.
const numberFor = (key) => (key === AGREEMENT ? undefined : crypto.randomUUID?.());

/** Puts it on record: when, and to which version of our texts (GDPR Art. 7(1)). */
export const putOnRecord = (key) => keep(localStorage, key, JSON.stringify({ version: TEXTS_VERSION, at: new Date().toISOString(), id: numberFor(key) }));

// The version of our texts it was given for. Until December 2026 only the word
// "true" was stored, by a card that had no box to tick and did not say that a
// consent can be withdrawn: that is older than any version.
const versionOf = (key) => read(key)?.version || '';
/** Whether it was given for the texts of today. After a change the visitor is asked once again. */
export const isOnRecord = (key) => versionOf(key) >= TEXTS_VERSION;
/** Someone who agreed to our texts before they changed: they are told what is new (Digital Services Act Art. 14(2)). */
export const knowsOlderTexts = () => !isOnRecord(AGREEMENT) && [AGREEMENT, YOUTUBE_CONSENT].some((key) => !!localStorage.getItem(key));

const GIVEN_TO = [[YOUTUBE_CONSENT, 'youtube'], [APPLE_CONSENT, 'apple']];
const ended = () => {
	const ids = read(ENDED);
	return Array.isArray(ids) ? ids : [];
};

/**
 * What our server has to be told: it keeps a proof of every consent, and of its
 * end (Google's EU User Consent Policy asks for that). Each goes by its own
 * random number, without a word on who it is.
 */
export const unprovenConsents = () => [
	...GIVEN_TO.map(([key, to]) => ({ to, record: read(key) }))
		.filter(({ record }) => record?.id && !record.proven)
		.map(({ to, record }) => ({ id: record.id, to, version: record.version })),
	...ended().map((id) => ({ id, ended: true })),
];

/** The server has stored it. */
export const isProven = (id) => {
	if (ended().includes(id)) {
		const left = ended().filter((each) => each !== id);
		if (left.length > 0) keep(localStorage, ENDED, JSON.stringify(left));
		else localStorage.removeItem(ENDED);
		return;
	}
	for (const [key] of GIVEN_TO) {
		const record = read(key);
		if (record?.id === id) keep(localStorage, key, JSON.stringify({ ...record, proven: true }));
	}
};

const dropAll = (store) => {
	for (const key of Object.keys(store)) if (!OURS.test(key)) store.removeItem(key);
};

/**
 * Takes back both consents on this device, with what those scripts have stored
 * here, and starts over on the start page: a script stays in a page until the
 * page goes. The other tabs load anew by themselves (isWithdrawal).
 */
export function withdrawConsent() {
	const ids = GIVEN_TO.map(([key]) => read(key)?.id).filter(Boolean);
	if (ids.length > 0) keep(localStorage, ENDED, JSON.stringify([...ended(), ...ids].slice(-10)));
	localStorage.removeItem(YOUTUBE_CONSENT);
	localStorage.removeItem(APPLE_CONSENT);
	dropAll(localStorage);
	dropAll(sessionStorage);
	for (const cookie of document.cookie.split('; ')) {
		const name = cookie.split('=')[0];
		if (!name || OURS.test(name)) continue;
		for (const domain of ['', `; domain=${window.location.hostname}`]) document.cookie = `${name}=; max-age=0; path=/${domain}`;
	}
	keep(sessionStorage, WITHDRAWN, '1');
	window.location.assign('/');
}

/** Whether another tab has just withdrawn a consent this one may still use. */
export const isWithdrawal = ({ key, oldValue, newValue }) => [YOUTUBE_CONSENT, APPLE_CONSENT].includes(key) && !!oldValue && !newValue;

export const askLater = () => keep(sessionStorage, LATER, '1');
export const asksLater = () => sessionStorage.getItem(LATER) === '1';

export const justWithdrawn = () => sessionStorage.getItem(WITHDRAWN) === '1';
export const forgetWithdrawn = () => sessionStorage.removeItem(WITHDRAWN);
