// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert

// What the visitor has agreed to on this device: YouTube and Google, and on
// its own Apple Music (ConsentContext.jsx).
export const YOUTUBE_CONSENT = 'cuevote_cookie_consent';
export const APPLE_CONSENT = 'cuevote_apple_consent';
// For the start page, which says once that the consent is withdrawn.
const WITHDRAWN = 'cuevote_consent_withdrawn';
// What this site stores itself. Everything else under its address comes from
// the scripts of YouTube, Google and Apple, such as the sign-in to Apple Music.
const OURS = /^cuevote_/;

const dropAll = (store) => {
	for (const key of Object.keys(store)) if (!OURS.test(key)) store.removeItem(key);
};

/**
 * Takes back both consents on this device, with what those scripts have stored
 * here, and starts over on the start page: a script stays in a page until the
 * page goes. The other tabs load anew by themselves (isWithdrawal).
 */
export function withdrawConsent() {
	dropAll(localStorage);
	dropAll(sessionStorage);
	for (const cookie of document.cookie.split('; ')) {
		const name = cookie.split('=')[0];
		if (!name || OURS.test(name)) continue;
		for (const domain of ['', `; domain=${window.location.hostname}`]) document.cookie = `${name}=; max-age=0; path=/${domain}`;
	}
	sessionStorage.setItem(WITHDRAWN, '1');
	localStorage.removeItem(YOUTUBE_CONSENT);
	localStorage.removeItem(APPLE_CONSENT);
	window.location.assign('/');
}

/** Whether another tab has just withdrawn a consent this one may still use. */
export const isWithdrawal = ({ key, oldValue, newValue }) => [YOUTUBE_CONSENT, APPLE_CONSENT].includes(key) && !!oldValue && !newValue;

export const justWithdrawn = () => sessionStorage.getItem(WITHDRAWN) === '1';
export const forgetWithdrawn = () => sessionStorage.removeItem(WITHDRAWN);
