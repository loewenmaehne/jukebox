// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert

// The day each tab of the legal page last changed. A release that changes a
// text sets its date to the day it goes live. With a new date of the terms or
// the privacy policy every visitor is asked once again, and reads what is new:
// write that into `consent.changed`.
export const LEGAL_DATES = {
	terms: '2026-12-28',
	privacy: '2026-12-28',
	imprint: '2026-12-28',
	attributions: '2026-11-13',
};

// The version of the two texts a visitor agrees to: the day the later one of
// them changed. Kept with every agreement and consent (utils/consent.js).
export const TEXTS_VERSION = LEGAL_DATES.terms > LEGAL_DATES.privacy ? LEGAL_DATES.terms : LEGAL_DATES.privacy;

/** Such a date in the words of a language. */
export const inWords = (date, language) =>
	new Intl.DateTimeFormat(language, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date));
