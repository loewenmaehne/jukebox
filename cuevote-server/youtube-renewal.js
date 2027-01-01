// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
//
// Looks up every stored YouTube video again before two weeks are over. YouTube
// lets nobody keep what it told for more than 30 days without asking anew
// (Developer Policies, III.E.4.d). And what it told changes: a video is taken
// down, or may not play here any more (video-rules.js). A title goes by its age
// (cleanup-helpers.js), but an id has none: without this it would stay in a
// library or a queue for ever.
//
// index.js runs it once a day, after the clean-up, and once after a start. It
// asks about 50 videos at a time, one question after the other:
//
// - One that may play gets its new title, and is as young as on its first day.
// - One that may not leaves the libraries and the saved channels.
// - One that is missing from the answer is asked about once more. Missing
//   again, it is gone, and leaves everything.
//
// What YouTube does not answer for stays as it is, until the next day. The
// channels in memory hear at the end what came of it (Room.takeRenewal).
//
// Apple's songs are not asked about, and neither are an owner's bans, what the
// operator blocked, reports, and the entries of a programme.

const db = require('./db');
const logger = require('./logger');
const { MAX_METADATA_AGE_S } = require('./cleanup-helpers');
const { providerOfKey } = require('./track-keys');
const { isGone, parseDuration, refusalByYouTube, thumbnailOf } = require('./video-rules');
const { isQuotaExceeded } = require('./youtube-quota');

// A day before the clean-up would clear the title: this runs once a day.
const RENEW_AFTER_S = MAX_METADATA_AGE_S - 24 * 60 * 60;
// The most that videos.list takes in one question.
const BATCH = 50;
// Nobody waits for it: a question a second leaves the server to the channels.
const PAUSE_MS = 1000;
const TIMEOUT_MS = 10 * 1000;
// The share of the day's units that stays for the people who are there.
const KEPT_FREE = 1 / 5;
// After that many questions in a row without an answer it is no use today.
const MAX_FAILURES = 3;
// Nothing at all about more videos than this is rather a faulty answer than
// the end of them all.
const MAY_ALL_BE_GONE = 3;

const batches = (ids, size) => Array.from({ length: Math.ceil(ids.length / size) }, (_, n) => ids.slice(n * size, (n + 1) * size));

// What is stored of a video, from YouTube's answer.
function storedOf({ id, snippet, contentDetails }) {
    return {
        id,
        title: snippet.title,
        artist: snippet.channelTitle,
        thumbnail: thumbnailOf(snippet) || null,
        duration: parseDuration(contentDetails && contentDetails.duration) || null,
        category_id: snippet.categoryId || null,
        language: snippet.defaultAudioLanguage || snippet.defaultLanguage || null,
    };
}

/**
 * `rooms` is the map of the loaded channels, `quota` the day's count
 * (youtube-quota.js). `run` resolves with what came of it, or with null when
 * it did nothing: without a key there is nothing it could ask, and one run at
 * a time is enough.
 */
function createYouTubeRenewal({ apiKey, rooms, quota, pauseMs = PAUSE_MS }) {
    let isRunning = false;

    // YouTube's items for these videos, by id. Throws without an answer.
    async function askAbout(ids) {
        quota.startLookup();
        const params = new URLSearchParams({ id: ids.join(','), part: 'snippet,status,contentDetails', key: apiKey });
        const response = await fetch(`https://www.googleapis.com/youtube/v3/videos?${params}`, {
            headers: { 'Referer': process.env.URL || 'https://cuevote.com' },
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        const body = await response.json();
        if (!response.ok || !Array.isArray(body.items)) {
            throw Object.assign(new Error(`HTTP ${response.status}`), { quotaIsOut: isQuotaExceeded(body) });
        }
        return new Map(body.items.map((item) => [item.id, item]));
    }

    // Asks about these videos and stores the new titles at once.
    async function lookUp(due) {
        const renewed = new Set();
        const refused = new Set();
        const gone = new Set();
        const missing = [];
        let seen = null; // the last video YouTube has told about
        let questions = 0;
        let failures = 0; // in a row

        const mayAsk = () => failures < MAX_FAILURES && quota.lookupsLeft(KEPT_FREE) >= 1;
        async function ask(ids) {
            if (questions > 0) await new Promise((resolve) => setTimeout(resolve, pauseMs));
            questions += 1;
            try {
                const items = await askAbout(ids);
                failures = items.size === 0 && ids.length > MAY_ALL_BE_GONE ? failures + 1 : 0;
                return items;
            } catch (err) {
                failures = err.quotaIsOut ? MAX_FAILURES : failures + 1;
                logger.warn(`[YouTube] Renewal: no answer about ${ids.length} video(s): ${err.message}`);
                return null;
            }
        }
        // Keeps what the answer says about these videos. Returns those it does
        // not have.
        function take(ids, items) {
            const fresh = [];
            for (const item of ids.map((id) => items.get(id)).filter(Boolean)) {
                seen = item.id;
                if (!item.status || !item.snippet) continue; // It does not say enough.
                if (isGone(item) || refusalByYouTube(item)) refused.add(item.id);
                else fresh.push(storedOf(item));
            }
            db.upsertVideos(fresh);
            for (const { id } of fresh) renewed.add(id);
            return ids.filter((id) => !items.has(id));
        }

        for (const ids of batches(due, BATCH)) {
            if (!mayAsk()) break;
            const items = await ask(ids);
            if (items) missing.push(...take(ids, items));
        }
        // Once more about the missing ones, together with a video that YouTube
        // has just told about: is that one missing as well, the answer is a
        // faulty one.
        for (const ids of batches(missing, BATCH - 1)) {
            if (!mayAsk()) break;
            const witness = seen;
            const items = await ask(witness ? [witness, ...ids] : ids);
            if (!items) continue;
            const isSound = witness ? items.has(witness) : items.size > 0 || ids.length <= MAY_ALL_BE_GONE;
            if (isSound) for (const id of take(ids, items)) gone.add(id);
        }
        return { questions, renewed, refused, gone };
    }

    async function renew() {
        const stored = db.storedVideoIds();
        const unused = db.deleteUnusedVideos(stored);
        const due = db.videosToRenew(stored, Math.floor(Date.now() / 1000) - RENEW_AFTER_S)
            .filter((id) => providerOfKey(id) === 'youtube');
        const { questions, renewed, refused, gone } = await lookUp(due);

        // In one go: a channel in memory saves itself over what the database
        // has of it. One that is destroyed saves no more.
        const loaded = [...rooms.values()].filter((room) => !room.destroyed);
        db.removeVideos({ gone: [...gone], refused: [...refused] }, new Set(loaded.map((room) => room.id)));
        const leaving = new Set([...gone, ...refused]);
        for (const room of loaded) {
            try {
                room.takeRenewal(renewed, leaving);
            } catch (err) {
                logger.error({ err }, `[Room ${room.id}] Taking over the renewed videos failed`);
            }
        }
        return { due: due.length, questions, renewed: renewed.size, refused: refused.size, gone: gone.size, unused };
    }

    return {
        async run() {
            if (!apiKey || isRunning) return null;
            isRunning = true;
            try {
                const result = await renew();
                logger.info({ event: 'youtube_renewal', ...result }, '[YouTube] Stored videos looked up again');
                return result;
            } finally {
                isRunning = false;
            }
        },
    };
}

module.exports = { createYouTubeRenewal };
