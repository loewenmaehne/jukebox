// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
//
// The post behind a short TikTok link. Nothing else is asked of TikTok: its
// player alone shows a video, with its name, its picture and its length.
//
// TikTok answers a short link with the address it stands for. Only that line
// of the answer is read, and only the post's id and account are kept of it: the
// rest of the address says who shared it.

const { tikTokPostIn, tikTokShortLinkIn } = require('./links');

const TIMEOUT_MS = 6 * 1000;
// A short link may lead to another one.
const MAX_HOPS = 3;
// The short links looked up last: a link that goes round is asked about once.
const KEPT = 500;

const known = new Map(); // the short link -> its post

/**
 * @param {string} link as tikTokShortLinkIn gives it
 * @returns {Promise<{id: string, account: string|null, isPhoto: boolean}|null>}
 *   null when it leads to no post: an old link, a profile, a live video
 * @throws when TikTok does not answer
 */
async function postBehind(link) {
  if (known.has(link)) return known.get(link);
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let next = link;
  for (let hop = 0; hop < MAX_HOPS && next; hop++) {
    const res = await fetch(next, { redirect: 'manual', headers: { 'User-Agent': 'CueVote' }, signal });
    res.body?.cancel().catch(() => {});
    if (res.status === 429 || res.status >= 500) throw new Error(`TikTok answered ${res.status}`);
    const target = res.headers.get('location') || '';
    const post = tikTokPostIn(target);
    if (post) {
      if (known.size >= KEPT) known.delete(known.keys().next().value);
      known.set(link, post);
      return post;
    }
    next = tikTokShortLinkIn(target);
  }
  return null;
}

module.exports = { postBehind };
