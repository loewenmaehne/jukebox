// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import React from 'react';
import { Language } from '../contexts/LanguageContext';
import { Consent } from '../contexts/ConsentContext';
import { YouTubeDetails } from './ConsentParts';

// In place of the player, for someone who takes part without YouTube (App.jsx):
// in the channel, and where a preview opens. They have agreed to the terms when
// they joined, so the button asks for YouTube alone. An Apple Music channel
// shows this place for a moment while it opens, to people who have agreed to
// nothing: it stays empty.
export function CookieBlockedPlaceholder() {
	const { t } = Language.useLanguage();
	const { hasAgreed, giveConsent } = Consent.useConsent();
	if (!hasAgreed) return null;

	return (
		<div className="flex h-full w-full items-center justify-center overflow-y-auto bg-black p-4">
			<div className="w-full max-w-md space-y-4 rounded-2xl border border-line bg-card p-6 text-center">
				<h3 className="text-xl font-semibold text-ink">{t('cookie.title')}</h3>
				<YouTubeDetails />
				<button type="button" onClick={giveConsent} className="cv-btn cv-btn-accent h-11 font-semibold">
					{t('cookie.load')}
				</button>
			</div>
		</div>
	);
}
