// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
//
// A title that plays in another version than its music video carries
// `versionOf` (Room.js on the server): the video that YouTube shows only on
// its own site, and why. The room says so wherever the title stands, or a
// still cover in the place of a music video looks like a fault.

/**
 * The two sentences that say why another version plays. They state only what
 * YouTube does with the video, never whom it suits. For a reason this page
 * does not know there is no sentence.
 */
export function versionReason(versionOf, t) {
	if (versionOf?.code === 'AGE_RESTRICTED') return t('track.versionAge');
	return versionOf?.code === 'NOT_EMBEDDABLE' ? t('track.versionEmbed') : '';
}

/** Where the music video itself can be seen. */
export function musicVideoUrl(versionOf) {
	return `https://www.youtube.com/watch?v=${versionOf.videoId}`;
}

// How long a sentence about another version stays where it shows by itself
// (the answer under the suggest field, the bar of a TV): it takes longer to
// read than "Added" or a title.
export const VERSION_NOTE_MS = 10000;
