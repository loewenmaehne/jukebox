// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import React, { useContext } from 'react';
import { Consent } from '../contexts/ConsentContext';
import { GoogleSignInContext } from '../contexts/GoogleSignInContext';
import { GoogleGIcon } from './GoogleGIcon';

// Without the consent for Google, or without a client id, a press asks for the
// consent instead. The button stays the same element when it is given: the card
// that asked for it hands the focus back (CookieConsent.jsx).
export function GoogleAuthButton({ onLoginSuccess, className, render }) {
	const { hasConsent, askForConsent } = Consent.useConsent();
	const signIn = useContext(GoogleSignInContext);
	const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
	const isReady = hasConsent && !!clientId;

	const press = () => {
		if (!isReady) {
			askForConsent();
			return;
		}
		// The iOS app signs in by itself and hands over the token.
		const native = window.webkit?.messageHandlers?.nativeGoogleLogin;
		if (render && native) {
			window.handleNativeGoogleLogin = (token) => {
				// Like the answer of Google's own script.
				onLoginSuccess({ access_token: token });
				delete window.handleNativeGoogleLogin;
			};
			native.postMessage({ clientId });
			return;
		}
		signIn(onLoginSuccess);
	};

	if (render) return render(press, !isReady);

	// For callers that do not supply `render`. Multi-colour G icon and the words
	// "Sign in with Google" per Google's branding guidelines.
	return (
		<button onClick={press} className={`${className} ${isReady ? '' : 'opacity-50 cursor-not-allowed'}`} title={isReady ? undefined : 'Accept cookies to sign in'}>
			<GoogleGIcon className="w-5 h-5" />
			Sign in with Google
		</button>
	);
}
