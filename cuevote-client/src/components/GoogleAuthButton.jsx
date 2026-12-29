// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import React, { useContext } from 'react';
import { Consent } from '../contexts/ConsentContext';
import { GoogleSignInContext } from '../contexts/GoogleSignInContext';
import { GoogleGIcon } from './GoogleGIcon';
import { canSignInWithAndroidApp, signInWithAndroidApp } from '../utils/nativeBridge';
import { useWebSocketContext } from '../hooks/useWebSocketContext';
import { Language } from '../contexts/LanguageContext';

// Without the consent for Google, or without a client id, a press asks for the
// consent instead. The button stays the same element when it is given: the card
// that asked for it hands the focus back (CookieConsent.jsx).
export function GoogleAuthButton({ onLoginSuccess, className, render }) {
	const { hasConsent, askForConsent } = Consent.useConsent();
	const signIn = useContext(GoogleSignInContext);
	const { requestLoginNonce, showError } = useWebSocketContext() ?? {};
	const { t } = Language.useLanguage();
	const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
	const isReady = hasConsent && !!clientId;

	// Android app 1.1.0 and later: Google's sign-in refuses to run in a
	// WebView, so the app signs in with Credential Manager and hands back an
	// ID token. Older app versions fall through to the web sign-in below.
	// The token carries a one-time nonce from the server, so it cannot be
	// used a second time. Without a nonce the server refuses the token, so
	// the sign-in does not start and the person is asked to try again.
	const signInWithApp = () => {
		Promise.resolve(requestLoginNonce ? requestLoginNonce() : null)
			.then((nonce) => {
				if (!nonce) {
					showError?.(t('errors.signInUnavailable'), 'SIGN_IN_UNAVAILABLE');
					return null;
				}
				return signInWithAndroidApp(nonce);
			})
			.then((idToken) => {
				if (idToken) onLoginSuccess({ id_token: idToken });
			});
	};

	const press = () => {
		if (!isReady) {
			askForConsent();
			return;
		}
		if (canSignInWithAndroidApp()) {
			signInWithApp();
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
