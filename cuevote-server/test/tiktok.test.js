// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
//
// TikToks in a channel that plays YouTube videos. Room by room, with a made-up
// TikTok that answers short links.

require('./helpers/no-network');
const { describe, it, before, beforeEach, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { makeWorkDir } = require('./helpers/server');

const OWNER = { id: 'owner-1', email: 'owner@example.test', name: 'Room Owner', picture: '' };
const POST = '7725553944243522846';
const OTHER_POST = '7696944558126517526';
const KEY = `tt:video:${POST}`;
const linkTo = (id, account = 'somebody') => `https://www.tiktok.com/@${account}/video/${id}?is_from_webapp=1`;

describe('TikToks in a channel', () => {
  const cwd = process.cwd();
  const realFetch = globalThis.fetch;
  let dir;
  let db;
  let dbAsync;
  let Room;
  let moderation;
  let count = 0;
  let rooms = [];
  let forwards; // the code of a short link → where TikTok forwards it, or its status
  let asked; // every address that was asked for

  before(() => {
    dir = makeWorkDir();
    process.chdir(dir); // db.js and the worker open ./cuevote.db
    db = require('../db');
    dbAsync = require('../db-async');
    Room = require('../Room');
    moderation = require('../moderation');
    db.upsertUser(OWNER);
  });

  beforeEach(() => {
    [forwards, asked] = [{}, []];
    globalThis.fetch = async (url, options = {}) => {
      asked.push(String(url));
      const answer = forwards[new URL(url).pathname.split('/').filter(Boolean).at(-1)];
      if (answer === undefined) throw new Error(`Not expected: ${url}`);
      if (answer instanceof Error) throw answer;
      assert.equal(options.redirect, 'manual', 'the page itself is never fetched');
      return typeof answer === 'number' ? new Response(null, { status: answer }) : new Response(null, { status: 302, headers: { location: answer } });
    };
  });

  afterEach(() => {
    for (const room of rooms) room.destroy();
    rooms = [];
  });

  after(() => {
    globalThis.fetch = realFetch;
    dbAsync.shutdown();
    process.chdir(cwd);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  function load(state = {}) {
    const room = new Room(`tiktok-${++count}`, 'TikTok', 'test-key', { owner_id: OWNER.id, is_public: 1 });
    Object.assign(room.state, { autoRefill: false, allowTikTok: true, ...state });
    rooms.push(room);
    return room;
  }

  function person(user = { id: `guest:${++count}`, isGuest: true }) {
    const sent = [];
    return { readyState: 1, user, termsVersion: 1, bufferedAmount: 0, send: (data) => sent.push(JSON.parse(data)), sent };
  }
  const host = () => person({ ...OWNER });

  // What the room answers. The pause between two suggestions is over each time,
  // unless a test is about it.
  async function suggest(room, ws, query) {
    ws.lastSuggestionTime = null;
    ws.sent.length = 0;
    await room.handleMessage(ws, { type: 'SUGGEST_SONG', payload: { query } });
    const answers = ws.sent.filter(({ type }) => ['success', 'info', 'error'].includes(type));
    assert.equal(answers.length, 1, 'one answer');
    return answers[0];
  }

  const queued = (room) => room.state.queue.map(({ videoId }) => videoId);
  const song = (id, more = {}) => ({ id, videoId: id.padEnd(11, 'x'), title: id, artist: 'Artist', duration: 200, score: 0, voters: {}, ...more });
  const post = (id, more = {}) => ({ id, videoId: `tt:video:${POST}`, title: '@somebody', artist: 'TikTok', duration: null, score: 0, voters: {}, ...more });

  // A room where this TikTok plays, for `elapsed` seconds so far.
  function playing(track, { elapsed = 0, next = [song('next')], ...state } = {}) {
    const room = load(state);
    const current = { ...track, startedAt: Date.now() - elapsed * 1000 };
    room.updateState({ queue: [current, ...next], currentTrack: current, isPlaying: true, progress: elapsed });
    return room;
  }
  const report = (room, ws, duration, { position = 0, trackId = room.state.currentTrack.id } = {}) =>
    room.handleMessage(ws, { type: 'UPDATE_DURATION', payload: { duration, trackId, position, audible: true } });
  const fail = (room, ws, errorCode, trackId = room.state.currentTrack.id) =>
    room.handleMessage(ws, { type: 'PLAYBACK_ERROR', payload: { videoId: room.state.currentTrack.videoId, errorCode, trackId } });

  describe('a link', () => {
    it('goes in under the name of its account, and TikTok is asked nothing', async () => {
      const room = load();
      assert.equal((await suggest(room, person(), `Look at this ${linkTo(POST)}`)).type, 'success');
      const [track] = room.state.queue;
      assert.deepEqual([track.videoId, track.title, track.artist, track.thumbnail, track.duration], [KEY, '@somebody', 'TikTok', null, null]);
      assert.deepEqual(asked, []);
    });

    it('plays at once: YouTube is asked about its own videos only', async () => {
      const room = load();
      await suggest(room, person(), linkTo(POST));
      assert.equal(room.shownState().currentTrack?.videoId, KEY);
      assert.deepEqual(db.uncheckedVideos([KEY, 'aaaaaaaaaaa']), ['aaaaaaaaaaa']);
    });

    it('may be the short one from the app, which is looked up once', async () => {
      forwards = { ShortOne1: `https://www.tiktok.com/@some.body/video/${POST}?_r=1&share_user=secret`, NoName11: `https://www.tiktok.com/@/video/${OTHER_POST}?_r=1` };
      for (let i = 0; i < 2; i++) {
        const room = load();
        assert.equal((await suggest(room, person(), 'https://vm.tiktok.com/ShortOne1/')).type, 'success');
        assert.deepEqual(room.state.queue.map(({ videoId, title }) => [videoId, title]), [[KEY, '@some.body']]);
        assert.ok(!JSON.stringify(room.state).includes('secret'), 'nothing else of the address is kept');
      }
      assert.deepEqual(asked, ['https://vm.tiktok.com/ShortOne1/']);

      // TikTok does not always say whose it is.
      const room = load();
      await suggest(room, person(), 'https://vt.tiktok.com/NoName11');
      assert.deepEqual(room.state.queue.map(({ videoId, title }) => [videoId, title]), [[`tt:video:${OTHER_POST}`, 'TikTok']]);
    });

    it('may lead there over a second short one', async () => {
      forwards = { FirstHop1: 'https://www.tiktok.com/t/SecondHop/', SecondHop: linkTo(POST) };
      const room = load();
      await suggest(room, person(), 'https://vm.tiktok.com/FirstHop1/');
      assert.deepEqual(queued(room), [KEY]);
    });

    it('is refused with the reason, and the right one may follow at once', async () => {
      forwards = {
        Profile11: 'https://www.tiktok.com/@somebody', OldLink11: 'https://www.tiktok.com/?_r=1',
        Elsewhere: 'https://example.org/@somebody/', Busy11111: 503, TooMany11: 429, NoNet1111: new Error('no answer'),
        Photos111: `https://www.tiktok.com/@/photo/${POST}?_r=1`,
      };
      const room = load();
      const ws = person();
      for (const [query, code] of [
        ['https://vm.tiktok.com/Profile11/', 'VIDEO_NOT_FOUND'],
        ['https://vm.tiktok.com/OldLink11/', 'VIDEO_NOT_FOUND'],
        ['https://vm.tiktok.com/Elsewhere/', 'VIDEO_NOT_FOUND'],
        ['https://vm.tiktok.com/Busy11111/', 'TIKTOK_NO_ANSWER'],
        ['https://vm.tiktok.com/TooMany11/', 'TIKTOK_NO_ANSWER'],
        ['https://vm.tiktok.com/NoNet1111/', 'TIKTOK_NO_ANSWER'],
        ['https://vm.tiktok.com/Photos111/', 'TIKTOK_PHOTOS'],
        [`https://www.tiktok.com/@somebody/photo/${POST}`, 'TIKTOK_PHOTOS'],
        ['https://www.tiktok.com/@somebody', 'LINK_NOT_SUPPORTED'],
      ]) {
        assert.equal((await suggest(room, ws, query)).code, code, query);
        assert.equal(ws.lastSuggestionTime, null, query);
      }
      assert.ok(asked.every((url) => url.startsWith('https://vm.tiktok.com/')), 'nobody else is asked');
      assert.deepEqual(queued(room), []);
    });

    it('spends of a person\'s own budget for short links', async () => {
      const room = load({ duplicateCooldown: 0 });
      const [ws, other] = [person(), person()];
      for (let i = 0; i < 11; i++) forwards[`Budget${i}xx`] = linkTo(String(7000000000000000000n + BigInt(i)));
      for (let i = 0; i < 10; i++) assert.equal((await suggest(room, ws, `https://vm.tiktok.com/Budget${i}xx/`)).type, 'success');
      const refused = await suggest(room, ws, 'https://vm.tiktok.com/Budget10xx/');
      assert.equal(refused.code, 'SUGGESTED_TOO_SOON');
      assert.ok(refused.retryAfter >= 1 && refused.retryAfter <= 6, `retryAfter ${refused.retryAfter}`);
      // A full link costs nothing, and nobody pays for somebody else.
      assert.equal((await suggest(room, ws, linkTo(POST))).type, 'success');
      assert.equal((await suggest(room, other, 'https://vm.tiktok.com/Budget10xx/')).type, 'success');
    });
  });

  describe('what the channel takes', () => {
    it('is the owner\'s to say, and no TikTok unless they do', async () => {
      const plain = new Room('plain', 'Plain', null, { owner_id: OWNER.id });
      rooms.push(plain);
      assert.equal(plain.state.allowTikTok, false);
      const room = load();
      room.state.allowTikTok = false;
      for (const query of [linkTo(POST), 'https://vm.tiktok.com/ShortOne2/']) assert.equal((await suggest(room, person(), query)).code, 'TIKTOK_OFF');
      assert.deepEqual(asked, [], 'a short link is not even looked up');
      // The owner's own suggestions pass where the owner set it so.
      room.state.ownerBypass = false;
      assert.equal((await suggest(room, host(), linkTo(POST))).code, 'TIKTOK_OFF');
      room.state.ownerBypass = true;
      assert.equal((await suggest(room, host(), linkTo(POST))).type, 'success');

      const guest = person();
      await room.handleMessage(guest, { type: 'UPDATE_SETTINGS', payload: { allowTikTok: true } });
      assert.equal(room.state.allowTikTok, false, 'a guest cannot');
      await room.handleMessage(host(), { type: 'UPDATE_SETTINGS', payload: { allowTikTok: true } });
      assert.equal(room.state.allowTikTok, true);
    });

    it('is no TikTok where only music videos go', async () => {
      assert.equal((await suggest(load({ musicOnly: true }), person(), linkTo(POST))).code, 'MUSIC_ONLY');
    });

    it('is not what the owner banned or the operator blocked', async () => {
      const room = load({ bannedVideos: [{ videoId: KEY, title: '@somebody' }] });
      assert.equal((await suggest(room, person(), linkTo(POST))).code, 'VIDEO_BANNED');
      moderation.blockVideo(`tt:video:${OTHER_POST}`, 'illegal');
      try {
        assert.equal((await suggest(room, person(), linkTo(OTHER_POST))).type, 'error');
        assert.deepEqual(queued(room), []);
      } finally {
        moderation.unblockVideo(`tt:video:${OTHER_POST}`);
      }
    });

    it('is two videos of one account, but not the same one again', async () => {
      const room = load({ duplicateCooldown: 10 });
      assert.equal((await suggest(room, person(), linkTo(POST))).type, 'success');
      assert.equal((await suggest(room, person(), linkTo(OTHER_POST))).type, 'success');
      assert.equal((await suggest(room, person(), linkTo(POST, 'renamed'))).code, 'RECENTLY_PLAYED');
      assert.deepEqual(queued(room), [KEY, `tt:video:${OTHER_POST}`]);
    });

    it('waits for the host where the host decides', async () => {
      const room = load({ suggestionMode: 'manual' });
      assert.equal((await suggest(room, person(), linkTo(POST))).type, 'info');
      assert.deepEqual(room.state.pendingSuggestions.map(({ videoId }) => videoId), [KEY]);
    });
  });

  describe('the clock', () => {
    it('goes by the first player that shows it', async () => {
      const room = playing(post('a'), { elapsed: 3 });
      const guest = person();
      await report(room, guest, 10.5, { position: 0.4 });
      assert.equal(room.state.currentTrack.duration, 10.5);
      assert.ok(Math.abs(room.exactPosition() - 0.4) < 0.1, `the time it took to load is not cut off: ${room.exactPosition()}`);
      assert.equal(room.state.progress, 0);

      // A later one changes nothing, wherever it is.
      await report(room, person(), 10.5, { position: 9 });
      assert.ok(room.exactPosition() < 1);
      room.state.currentTrack.startedAt = Date.now() - 10 * 1000;
      room.tick();
      assert.equal(room.state.currentTrack.id, 'a');
      room.state.currentTrack.startedAt = Date.now() - 11 * 1000;
      room.tick();
      assert.equal(room.state.currentTrack.id, 'next');
      assert.deepEqual(room.state.history.map(({ videoId, duration }) => [videoId, duration]), [[KEY, 10.5]], 'the library knows how long it is');
    });

    it('never jumps ahead', async () => {
      const room = playing(post('a'), { elapsed: 3 });
      await report(room, person(), 60, { position: 50 });
      assert.ok(Math.abs(room.exactPosition() - 3) < 0.1, String(room.exactPosition()));
    });

    it('believes the owner first, and of the others the middle one', async () => {
      const room = playing(post('a'), { maxDuration: 0 });
      const liar = person();
      await report(room, liar, 3000);
      assert.equal(room.state.currentTrack.duration, 3000);
      for (let i = 0; i < 3; i++) await report(room, liar, 3000);
      await report(room, person(), 20);
      await report(room, person(), 20);
      assert.equal(room.state.currentTrack.duration, 20);
      await report(room, host(), 21);
      assert.equal(room.state.currentTrack.duration, 21);
      for (let i = 0; i < 5; i++) await report(room, person(), 500);
      assert.equal(room.state.currentTrack.duration, 21);
    });

    it('moves on by itself where nobody shows it', () => {
      const room = playing(post('a'), { elapsed: 59 });
      room.tick();
      assert.equal(room.state.currentTrack.id, 'a');
      room.state.currentTrack.startedAt -= 2000;
      room.tick();
      assert.equal(room.state.currentTrack.id, 'next');
    });

    it('keeps a very short one on for a moment, and a long one to the channel\'s limit', async () => {
      const short = playing(post('a'));
      await report(short, person(), 1.2);
      assert.equal(short.state.currentTrack.duration, 5);

      const long = playing(post('a', { suggestedBy: 'guest:x' }), { maxDuration: 120 });
      await report(long, person(), 600);
      assert.equal(long.state.currentTrack.duration, 120);
      const own = playing(post('a', { suggestedBy: OWNER.id }), { maxDuration: 120, ownerBypass: true });
      await report(own, person(), 600);
      assert.equal(own.state.currentTrack.duration, 600);
    });

    it('hears no page without a player, and nothing about another entry', async () => {
      const room = playing(post('a'), { playlistViewMode: true });
      await report(room, person(), 12);
      await report(room, host(), 12, { trackId: 'before' });
      assert.equal(room.state.currentTrack.duration, null);
      await report(room, host(), 12);
      assert.equal(room.state.currentTrack.duration, 12);
    });

    it('takes a YouTube video\'s length from the owner only, as before', async () => {
      const room = playing(song('a', { duration: null }));
      await report(room, person(), 12);
      assert.equal(room.state.currentTrack.duration, null);
      await report(room, host(), 12);
      assert.equal(room.state.currentTrack.duration, 12);
    });
  });

  describe('one that does not play', () => {
    it('gives way at once when the owner\'s player says it is gone', async () => {
      const room = playing(post('a'));
      await fail(room, host(), 1001);
      assert.equal(room.state.currentTrack.id, 'next');
      assert.deepEqual(room.state.history, [], 'it never played');
      assert.equal(room.failedTrackStreak, 0, 'that says nothing about the host');
      assert.deepEqual(asked, [], 'YouTube is not asked about it');
    });

    it('leaves the library too when it is gone for the owner, and for nobody else', async (t) => {
      t.mock.timers.enable({ apis: ['setTimeout'] });
      const played = [{ ...post('before'), playedAt: 1 }, { ...song('b'), playedAt: 2 }];
      const room = playing(post('a'), { history: played });
      await fail(room, person(), 1001);
      t.mock.timers.tick(4000);
      assert.equal(room.state.currentTrack.id, 'next');
      assert.deepEqual(room.state.history.map((track) => track.id), ['before', 'b'], 'a guest may be wrong');

      for (const [code, left] of [[2005, ['before', 'b']], [1001, ['b']]]) {
        const again = playing(post('a'), { history: played });
        await fail(again, host(), code);
        t.mock.timers.tick(15000);
        assert.equal(again.state.currentTrack.id, 'next');
        assert.deepEqual(again.state.history.map((track) => track.id), left, String(code));
      }
    });

    it('gives way after a moment when a guest\'s says so, unless it plays on another', async (t) => {
      t.mock.timers.enable({ apis: ['setTimeout'] });
      const room = playing(post('a'));
      await fail(room, person(), 1001);
      t.mock.timers.tick(3999);
      assert.equal(room.state.currentTrack.id, 'a');
      t.mock.timers.tick(1);
      assert.equal(room.state.currentTrack.id, 'next');

      const stays = playing(post('a'));
      const watching = person();
      stays.addClient(watching);
      await fail(stays, person(), 1001);
      await report(stays, watching, 30);
      await fail(stays, person(), 1001);
      t.mock.timers.tick(60000);
      assert.equal(stays.state.currentTrack.id, 'a');
      // Once that one cannot play it either, or has gone, it gives way.
      stays.removeClient(watching);
      await fail(stays, person(), 1001);
      t.mock.timers.tick(4000);
      assert.equal(stays.state.currentTrack.id, 'next');
    });

    it('gets more time when it only could not be loaded', async (t) => {
      t.mock.timers.enable({ apis: ['setTimeout'] });
      for (const code of [2001, 2005, 3001]) {
        const room = playing(post('a'));
        await fail(room, host(), code);
        t.mock.timers.tick(14999);
        assert.equal(room.state.currentTrack.id, 'a', String(code));
        t.mock.timers.tick(1);
        assert.equal(room.state.currentTrack.id, 'next', String(code));
      }
      // 3002: the browser did not let it start by itself. That is the viewer's
      // to solve, and nothing is wrong with the video.
      const room = playing(post('a'));
      for (const code of [3002, 150, 'stuck_on_load']) await fail(room, host(), code);
      await fail(room, host(), 1001, 'before');
      t.mock.timers.tick(60000);
      assert.equal(room.state.currentTrack.id, 'a');
    });
  });

  describe('the library', () => {
    const library = (...tracks) => tracks.map((track, i) => ({ ...track, playedAt: Date.now() - (i + 1) * 1000 }));

    it('brings a TikTok back only where nothing else has played', async () => {
      const withSongs = load({ allowTikTok: true });
      withSongs.checkVideoAvailability = async (ids) => new Map(ids.map((id) => [id, null]));
      withSongs.state.history = library(post('a'), song('b'), song('c'));
      await withSongs.populateQueueFromHistory();
      assert.ok(withSongs.state.queue.length > 0);
      assert.ok(withSongs.state.queue.every(({ videoId }) => !videoId.startsWith('tt:')), JSON.stringify(queued(withSongs)));

      for (const [state, expected] of [[{}, [KEY]], [{ allowTikTok: false }, []], [{ musicOnly: true }, []]]) {
        const room = load(state);
        room.checkVideoAvailability = withSongs.checkVideoAvailability;
        room.state.history = library(post('a'));
        await room.populateQueueFromHistory();
        assert.deepEqual(queued(room), expected, JSON.stringify(state));
      }
    });

    it('brings one back when YouTube does not answer about the other videos', async () => {
      const room = load();
      room.state.history = library(song('b'), post('a'));
      await room.populateQueueFromHistory({ checkedOnly: true });
      assert.deepEqual(queued(room), [KEY]);
    });

    it('asks YouTube about its own videos only', async () => {
      const room = load();
      const questions = [];
      globalThis.fetch = async (url) => {
        questions.push(new URL(url).searchParams.get('id'));
        return { ok: true, status: 200, json: async () => ({ items: [] }) };
      };
      const known = await room.checkVideoAvailability([KEY, 'aaaaaaaaaaa']);
      assert.deepEqual(questions, ['aaaaaaaaaaa']);
      assert.ok(known.has(KEY), 'a TikTok may still be there');
    });
  });
});
