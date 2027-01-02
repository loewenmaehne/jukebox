// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
//
// Track keys, as the server writes them into `videoId` (see
// cuevote-server/track-keys.js):
//
//   dQw4w9WgXcQ            YouTube video
//   am:video:1258705880    Apple Music music video
//   am:song:1440899467     Apple Music song
//   tt:video:76969445581   TikTok video (its id has 19 digits)

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const APPLE_KEY = /^am:(video|song):([0-9]{1,20})$/;
const KIND_BY_SEGMENT = { video: 'musicVideo', song: 'song' };
const TIKTOK_KEY = /^tt:video:([0-9]{15,20})$/;
const TIKTOK_ACCOUNT = /^@[\w.-]+$/;

/**
 * @returns {{provider: 'youtube', id: string} |
 *           {provider: 'apple', kind: 'musicVideo'|'song', id: string} |
 *           {provider: 'tiktok', id: string} | null}
 */
export function parseTrackKey(key) {
    if (typeof key !== 'string') return null;
    if (YOUTUBE_ID.test(key)) return { provider: 'youtube', id: key };
    const match = APPLE_KEY.exec(key);
    if (match) return { provider: 'apple', kind: KIND_BY_SEGMENT[match[1]], id: match[2] };
    const tikTok = TIKTOK_KEY.exec(key);
    if (tikTok) return { provider: 'tiktok', id: tikTok[1] };
    return null;
}

export function isAppleKey(key) {
    return typeof key === 'string' && APPLE_KEY.test(key);
}

export function isYouTubeKey(key) {
    return typeof key === 'string' && YOUTUBE_ID.test(key);
}

export function isTikTokKey(key) {
    return typeof key === 'string' && TIKTOK_KEY.test(key);
}

/**
 * A TikTok on TikTok itself. The room names it after its account ("@name");
 * where it could not learn that, TikTok finds the video by its number.
 */
export function tikTokUrl({ videoId, title }) {
    const account = TIKTOK_ACCOUNT.test(title || '') ? title : '@';
    return `https://www.tiktok.com/${account}/video/${parseTrackKey(videoId).id}`;
}

/** A list with TikToks says of every title where it comes from. */
export const hasTikToks = (tracks) => tracks.some((track) => isTikTokKey(track?.videoId));
/** A list with videos from YouTube says what in it is CueVote's (OwnDataNote). */
export const hasYouTubeVideos = (tracks) => tracks.some((track) => isYouTubeKey(track?.videoId));
