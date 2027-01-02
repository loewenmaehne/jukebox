// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
//
// The links in a text that somebody typed, pasted or shared from another app.

// A YouTube link to one video, wherever in the text it stands.
const YOUTUBE_VIDEO = /(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?|shorts|live)\/|.*[?&]v=)|youtu\.be\/)([^"&?/\s]{11})/;

// A TikTok link to one post, with the account's name where the link has it:
// "/@/video/7…" has none.
const TIKTOK_POST = /(?<![\w.-])(?:[a-z]+\.)?tiktok\.com\/(?:@([\w.]*)\/(video|photo)\/|(?:v|embed(?:\/v2)?|player\/v1|i18n\/share\/video|share\/video)\/)(\d{15,20})(?!\d)/i;
// What TikTok's app shares: a short link, which TikTok forwards to the post.
const TIKTOK_SHORT = /(?<![\w.-])(?:(vm|vt)\.tiktok\.com\/|(?:www\.|m\.|lite\.)?tiktok\.com\/t\/)([A-Za-z0-9]{5,20})(?![A-Za-z0-9])/i;

// An address up to the next space, and what a sentence puts right behind one.
const ADDRESS = /\bhttps?:\/\/[^\s<>"]+/i;
const AFTER_ADDRESS = /[.,;:!?)\]}'»“”]+$/;

/** The id of the YouTube video a text links to, or null. */
function youTubeVideoIn(text) {
  return YOUTUBE_VIDEO.exec(text)?.[1] ?? null;
}

/** The TikTok post a text links to, as { id, account, isPhoto }, or null. */
function tikTokPostIn(text) {
  const match = TIKTOK_POST.exec(text);
  return match && { id: match[3], account: match[1] || null, isPhoto: match[2]?.toLowerCase() === 'photo' };
}

/** The address of the short TikTok link in a text, or null. */
function tikTokShortLinkIn(text) {
  const match = TIKTOK_SHORT.exec(text);
  if (!match) return null;
  return match[1] ? `https://${match[1].toLowerCase()}.tiktok.com/${match[2]}/` : `https://www.tiktok.com/t/${match[2]}/`;
}

/** The first web address in a text, or null. */
function addressIn(text) {
  return ADDRESS.exec(text)?.[0].replace(AFTER_ADDRESS, '') ?? null;
}

module.exports = { addressIn, tikTokPostIn, tikTokShortLinkIn, youTubeVideoIn };
