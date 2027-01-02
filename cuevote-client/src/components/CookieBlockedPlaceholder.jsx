// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
import React from 'react';
import { Language } from '../contexts/LanguageContext';
import { Consent } from '../contexts/ConsentContext';
import { YouTubeDetails } from './ConsentParts';
import { ConsentPlace } from './ConsentPlace';

// In the place of YouTube's player, for someone who takes part without it: in
// the room itself, and where a preview would play. An Apple Music channel
// shows this place for a moment while it opens, to people who have agreed to
// nothing: it stays empty.
export function CookieBlockedPlaceholder() {
	const { t } = Language.useLanguage();
	const { giveConsent } = Consent.useConsent();
	return (
		<ConsentPlace title={t('cookie.title')} accept={t('cookie.load')} onAccept={giveConsent}>
			<YouTubeDetails />
		</ConsentPlace>
	);
}
