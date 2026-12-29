// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
//
// YouTube shows some music videos only on its own site. The song itself is
// mostly there a second time, as plain sound from the artist, and CueVote
// takes that one (other-version.js): by itself for whoever searched for words,
// and on request for whoever pasted the link of the video.

const { describe, it, before, after, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { otherVersion, songSearch } = require('../other-version');
const { guestProgramme } = require('../programme');
const { OtherVersionPayload } = require('../schemas');
const { makeWorkDir, waitFor } = require('./helpers/server');

const PLAYS = { status: { embeddable: true, madeForKids: false }, contentDetails: { duration: 'PT3M', contentRating: {} } };
const AGE_LIMIT = { ...PLAYS, contentDetails: { duration: 'PT3M', contentRating: { ytRating: 'ytAgeRestricted' } } };
const NO_PLAYER = { ...PLAYS, status: { embeddable: false } };
const FOR_KIDS = { ...PLAYS, status: { embeddable: true, madeForKids: true } };

// What YouTube says about a video.
const item = (title, channelTitle, rules = PLAYS, snippet = {}) => ({
  ...rules, snippet: { title, channelTitle, categoryId: '10', liveBroadcastContent: 'none', thumbnails: {}, ...snippet },
});

describe('the same song in another upload', () => {
  const upload = (title, channel, n, rules) => ({ id: `upload${n}`, ...item(title, channel, rules) });
  const video = (title, channel) => ({ id: 'video', ...item(title, channel, AGE_LIMIT) });
  const named = (other) => other && `${other.snippet.title} | ${other.snippet.channelTitle}`;

  // Titles and channels as they are on YouTube.
  const uploads = [
    ['Rihanna - Needed Me (Lyrics)', 'Cakes & Eclairs'],
    ['Needed Me', 'Rihanna Karaoke'],
    ['Rihanna - Needed Me', 'Rihanna HD'],
    ['Needed Me (W&W Remix)', 'Rihanna - Topic'],
    ['Umbrella', 'Rihanna - Topic'],
    ['Needed Me', 'Rihanna - Topic'],
    ['Bitch Better Have My Money', 'Rihanna - Topic'],
    ['Kanye West Famous Video | In Bed with Taylor Swift, Trump & More', 'ABC News'],
    ['Famous', 'French Montana - Topic'],
    ['Famous', 'Kanye West - Topic'],
    ['Ich tu dir weh ("Smallboy" Remix By Jochen Schmalbach)', 'Rammstein - Topic'],
    ['Ich tu dir weh (Radio Edit)', 'Rammstein - Topic'],
    ['Deutschland (RMX By Richard Z. Kruspe)', 'Rammstein - Topic'],
    ['Deutschland (Live in Mexico City)', 'Rammstein - Topic'],
    ['Deutschland', 'The World Of Rammstein - Topic'],
    ['Dedication to My Ex (Tribute Version)', 'Tribute Stars - Topic'],
    ['Dedication To My Ex (Miss That)', 'Lloyd - Topic'],
    ['S&M (Dave Aude Club)', 'Rihanna - Topic'],
    ['Closer (Precursor)', 'Nine Inch Nails - Topic'],
    ['Closer To God', 'Nine Inch Nails - Topic'],
    ['Closer', 'Nine Inch Nails - Topic'],
    ['...', 'Black Sabbath - Topic'],
    ['Paranoid', 'Black Sabbath - Topic'],
    ['Black Sabbath', 'Black Sabbath - Topic'],
    ['Unholy', 'Sam Smith - Topic'],
    ['3 a.m.', 'Eminem - Topic'],
    ['Kill This Love', 'BLACKPINK - Topic'],
    ['DDU-DU DDU-DU', 'BLACKPINK - Topic'],
    ['Titanium (feat. Sia)', 'David Guetta - Topic'],
    ['アイドル', 'YOASOBI - Topic'],
    ['Purple Rain', 'Prince - Topic'],
    ['Smile', 'Lady Gaga - Topic'],
    ['El Farsante', 'Ozuna - Topic'],
    ['El Farsante (Remix)', 'Ozuna - Topic'],
    ['Come To Daddy (Pappy Mix)', 'Aphex Twin - Topic'],
    ['スパークル (movie ver.)', 'RADWIMPS - Topic'],
    ['봄날', 'BTS - Topic'],
    ['EARFQUAKE', 'Tyler, The Creator - Topic'],
    ['FUCK YOU', 'CeeLo Green - Topic'],
    ['Nxde', '(G)I-DLE - Topic'],
    ['TiK ToK', 'Kesha - Topic'],
    ['Highway to Hell', 'AC/DC - Topic'],
    ['Smack My Bitch Up (Bonus Track)', 'The Prodigy - Topic'],
    ['3', 'Britney Spears - Topic'],
    ['Hurt, Pt. II', 'Arcade - Topic'],
    ['KICK BACK', 'Kenshi Yonezu - Topic'],
    ['Mein Block', 'Sido - Topic'],
    ['0815', 'Farid Bang - Topic'],
    ['Live Forever (Live)', 'Oasis - Topic'],
    ['Live Forever (Remastered 2014)', 'Oasis - Topic'],
  ].map(([title, channel], n) => upload(title, channel, n));

  const found = (title, channel, items = uploads) => named(otherVersion(video(title, channel), items));

  it('is found by the name of the song, on a channel of the artist', () => {
    for (const [title, channel, expected] of [
      ['Rihanna - Needed Me', 'RihannaVEVO', 'Needed Me | Rihanna - Topic'],
      ['Rihanna - Needed Me', 'A Record Label', 'Needed Me | Rihanna - Topic'],
      ['Rihanna - Needed Me', 'Cakes & Eclairs', 'Needed Me | Rihanna - Topic'],
      ['Needed Me - Rihanna', 'RihannaVEVO', 'Needed Me | Rihanna - Topic'],
      ['Needed Me | ANTI', 'RihannaVEVO', 'Needed Me | Rihanna - Topic'],
      ['Needed Me by Rihanna', 'A Record Label', 'Needed Me | Rihanna - Topic'],
      ['Rihanna Needed Me Official Video HD', 'RihannaVEVO', 'Needed Me | Rihanna - Topic'],
      ['Rihanna - Bitch Better Have My Money (Explicit)', 'RihannaVEVO', 'Bitch Better Have My Money | Rihanna - Topic'],
      ['Rihanna — B**** Better Have My Money', 'RihannaVEVO', 'Bitch Better Have My Money | Rihanna - Topic'],
      ['Kanye West - Famous', 'KanyeWestVEVO', 'Famous | Kanye West - Topic'],
      ['Famous', 'KanyeWestVEVO', 'Famous | Kanye West - Topic'],
      ['Rammstein - Ich Tu Dir Weh (Official 4K Video)', 'Rammstein Official', 'Ich tu dir weh (Radio Edit) | Rammstein - Topic'],
      ['Ich Tu Dir Weh', 'Rammstein Official', 'Ich tu dir weh (Radio Edit) | Rammstein - Topic'],
      ['Lloyd - Dedication To My Ex (Miss That) (Lyric Video) ft. André 3000, Lil Wayne', 'LloydVEVO', 'Dedication To My Ex (Miss That) | Lloyd - Topic'],
      ["Nine Inch Nails: Closer (Director's Cut)", 'Nine Inch Nails', 'Closer | Nine Inch Nails - Topic'],
      ['Black Sabbath - Black Sabbath', 'Black Sabbath', 'Black Sabbath | Black Sabbath - Topic'],
      ['Sam Smith, Kim Petras - Unholy (Official Music Video)', 'SamSmithWorldVEVO', 'Unholy | Sam Smith - Topic'],
      ['3 a.m. (Explicit) by Eminem | Eminem', 'EminemMusic', '3 a.m. | Eminem - Topic'],
      ["BLACKPINK - 'Kill This Love' M/V", 'BLACKPINK', 'Kill This Love | BLACKPINK - Topic'],
      ["BLACKPINK - '뚜두뚜두 (DDU-DU DDU-DU)' M/V", 'BLACKPINK', 'DDU-DU DDU-DU | BLACKPINK - Topic'],
      ["BTS (방탄소년단) '봄날 (Spring Day)' Official MV", 'HYBE LABELS', '봄날 | BTS - Topic'],
      ['David Guetta ft. Sia - Titanium (Official Video)', 'David Guetta', 'Titanium (feat. Sia) | David Guetta - Topic'],
      ['YOASOBI「アイドル」 Official Music Video', 'Ayase / YOASOBI', 'アイドル | YOASOBI - Topic'],
      ['米津玄師 - KICK BACK', 'Kenshi Yonezu  米津玄師', 'KICK BACK | Kenshi Yonezu - Topic'],
      ['EARFQUAKE | Tyler, The Creator', 'A Record Label', 'EARFQUAKE | Tyler, The Creator - Topic'],
      ['CeeLo Green - F**k You (Official Video)', 'CeeLo Green', 'FUCK YOU | CeeLo Green - Topic'],
      ["(G)I-DLE - 'Nxde' Official Music Video", 'i-dle (아이들)', 'Nxde | (G)I-DLE - Topic'],
      ['Ke$ha - TiK ToK', 'KeshaVEVO', 'TiK ToK | Kesha - Topic'],
      ['AC/DC - Highway to Hell (Official Video)', 'AC/DC', 'Highway to Hell | AC/DC - Topic'],
      ['Prodigy – Smack My Bitch Up', 'A Record Label', 'Smack My Bitch Up (Bonus Track) | The Prodigy - Topic'],
      ['Britney Spears - 3', 'BritneySpearsVEVO', '3 | Britney Spears - Topic'],
      ['Arcade // Hurt Part 2', 'Arcade', 'Hurt, Pt. II | Arcade - Topic'],
      ['Sido - Mein Block (Official HD Video) | Maske | Aggro Berlin', 'Aggro.TV', 'Mein Block | Sido - Topic'],
      ['Kollegah & Farid Bang - 0815', 'Selfmade Records', '0815 | Farid Bang - Topic'],
      ['Oasis - Live Forever', 'Oasis', 'Live Forever (Remastered 2014) | Oasis - Topic'],
    ]) assert.equal(found(title, channel), expected, title);
  });

  it('is no remix, no live take and no other song', () => {
    for (const [title, channel] of [
      ['Rammstein - Deutschland (Official Video)', 'Rammstein Official'],
      ['Rihanna - S&M', 'RihannaVEVO'],
      ['Rihanna - Diamonds', 'RihannaVEVO'],
      ['Rihanna - Needed Me Tonight', 'RihannaVEVO'],
      ['Aphex Twin - Come To Daddy', 'Aphex Twin'],
      // One word of its name.
      ['Lady Gaga, Bruno Mars - Die With A Smile', 'LadyGagaVEVO'],
      // The album is called like another song.
      ['Prince - When Doves Cry (Purple Rain)', 'Prince'],
      ['Prince - When Doves Cry | Purple Rain', 'Prince'],
      // Both are from the same film.
      ['RADWIMPS - 前前前世 (movie ver.)', 'radwimpsstaff'],
      // They have a song of their own name.
      ['Black Sabbath - Iron Man (Official Video)', 'Black Sabbath'],
      ['Iron Man (Black Sabbath)', 'Black Sabbath'],
      ['Black Sabbath - ???', 'Black Sabbath'],
    ]) assert.equal(found(title, channel), null, title);
  });

  it('stays the recording it was: a remix is no way out of the original, nor the other way round', () => {
    assert.equal(found('Rammstein - Deutschland (Live in Mexico City)', 'Rammstein Official'), 'Deutschland (Live in Mexico City) | Rammstein - Topic');
    assert.equal(found('Ozuna x Romeo Santos - El Farsante (Remix) | Official Video', 'Ozuna'), 'El Farsante (Remix) | Ozuna - Topic');
    assert.equal(found('Ozuna - El Farsante', 'Ozuna'), 'El Farsante | Ozuna - Topic');
    for (const kind of ['Live', 'Acoustic', 'Slowed + Reverb', 'Official Live Video', 'Demo Version', 'Cover']) {
      for (const title of [`Rihanna - Needed Me (${kind})`, `Rihanna - Needed Me | ${kind}`]) assert.equal(found(title, 'RihannaVEVO'), null, title);
    }
  });

  it('plays here itself and is music', () => {
    const only = (rules, snippet) => found('Rihanna - Needed Me', 'RihannaVEVO', [{ id: 'other', ...item('Needed Me', 'Rihanna - Topic', rules, snippet) }]);
    assert.equal(only(PLAYS), 'Needed Me | Rihanna - Topic');
    for (const rules of [AGE_LIMIT, NO_PLAYER, FOR_KIDS]) assert.equal(only(rules), null);
    assert.equal(only(PLAYS, { liveBroadcastContent: 'upcoming' }), null);
    assert.equal(only(PLAYS, { categoryId: '24' }), null);
    assert.equal(found('Rihanna - Needed Me', 'RihannaVEVO', []), null);
    assert.equal(otherVersion(video('Rihanna - Needed Me', 'RihannaVEVO'), [{ ...item('Needed Me', 'Rihanna - Topic'), id: 'video' }]), null);
  });

  it('is rather one that no country is left out of', () => {
    const inSomeCountries = { ...PLAYS, contentDetails: { ...PLAYS.contentDetails, regionRestriction: { blocked: ['DE'] } } };
    const items = [upload('Needed Me', 'Rihanna - Topic', 1, inSomeCountries), upload('Needed Me', 'Rihanna', 2), upload('Needed Me', 'Rihanna - Topic', 3)];
    assert.equal(otherVersion(video('Needed Me', 'RihannaVEVO'), items).id, 'upload2');
    assert.equal(otherVersion(video('Needed Me', 'RihannaVEVO'), items.slice(0, 1)).id, 'upload1');
  });

  it('is searched for by artist and song', () => {
    for (const [title, channel, expected] of [
      ['Lloyd - Dedication To My Ex (Miss That) (Lyric Video) ft. André 3000, Lil Wayne', 'LloydVEVO', 'Lloyd Dedication To My Ex'],
      ['David Guetta ft. Sia - Titanium (Official Video)', 'David Guetta', 'David Guetta Titanium'],
      ['Boef - Habiba prod. Monsif', 'Boef', 'Boef Habiba'],
      ['Needed Me | Rihanna', 'Rihanna', 'Rihanna Needed Me'],
      ['Needed Me', 'Rihanna', 'Rihanna Needed Me'],
      ['Rihanna Needed Me', 'Rihanna', 'Rihanna Needed Me'],
      ['Rihanna - Needed Me', 'A Record Label', 'Rihanna Needed Me'],
      ['Needed Me by Rihanna', 'A Record Label', 'Needed Me by Rihanna'],
      ['Full Video: Tum Hi Ho | Arijit Singh', 'T-Series', 'Tum Hi Ho Arijit Singh'],
      ['(Explicit)', 'Rihanna', 'Rihanna (Explicit)'],
    ]) assert.equal(songSearch(item(title, channel)), expected);
  });
});

describe('a music video that YouTube shows only on its own site', () => {
  const cwd = process.cwd();
  const OWNER = { id: 'owner-sub', email: 'owner@example.test', name: 'Room Owner', picture: '' };
  const guest = (n) => ({ id: `guest:${n}`, name: `Guest ${n}`, guestTag: `AB${n}`, isGuest: true });
  const id = (n) => `vid${String(n).padStart(8, '0')}`;
  const link = (n) => `https://www.youtube.com/watch?v=${id(n)}`;

  const NEEDED_ME = item('Rihanna - Needed Me', 'RihannaVEVO', AGE_LIMIT);
  const SOUND = item('Needed Me', 'Rihanna - Topic');
  const UMBRELLA = item('Umbrella', 'Rihanna - Topic');

  let dir;
  let db;
  let dbAsync;
  let Room;
  let rooms = [];
  let count = 0;
  let youtube; // number of the video → what YouTube says about it, in the order of a search
  let asked; // the numbers in every question about videos
  let searches; // what every search was for
  let onSearch; // runs while a search is on its way
  let onLookup; // runs while a question about videos is on its way
  let signals; // what would end each question
  const realFetch = globalThis.fetch;

  before(() => {
    dir = makeWorkDir();
    process.chdir(dir); // db.js and the worker open ./cuevote.db
    db = require('../db');
    dbAsync = require('../db-async');
    Room = require('../Room');
    db.upsertUser(OWNER);
  });

  beforeEach(() => {
    [youtube, asked, searches, signals, onSearch, onLookup] = [{}, [], [], [], () => {}, () => {}];
    globalThis.fetch = async (url, { signal }) => {
      signals.push(signal);
      const { pathname, searchParams } = new URL(url);
      const body = {};
      if (pathname.endsWith('/search')) {
        searches.push(Object.fromEntries(searchParams));
        onSearch();
        if (youtube.error) body.error = youtube.error;
        else body.items = Object.entries(youtube).map(([n, { snippet }]) => ({ id: { videoId: id(n) }, snippet }));
      } else {
        const numbers = searchParams.get('id').split(',').map((videoId) => Number(videoId.slice(3)));
        asked.push(numbers);
        body.error = onLookup();
        if (!body.error) body.items = numbers.filter((n) => youtube[n]).map((n) => ({ id: id(n), ...youtube[n] }));
      }
      return { ok: true, status: 200, json: async () => body };
    };
  });

  afterEach(() => {
    for (const room of rooms) room.destroy();
    rooms = [];
    // Nothing of what one test looked up helps the next.
    for (const n of [1, 2, 3, 4, 5, 6]) {
      db.forgetSearchTerm(link(n));
      db.refuseVideo(id(n));
    }
    db.forgetSearchTerm('needed me');
  });

  after(() => {
    globalThis.fetch = realFetch;
    dbAsync.shutdown();
    process.chdir(cwd);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  function load(state = {}, isPublic = 1) {
    const roomId = `other-${++count}`;
    db.createRoom({ id: roomId, name: roomId, description: 'test', owner_id: OWNER.id, color: 'from-gray-700 to-black', is_public: isPublic, password: null });
    const row = db.getRoom(roomId);
    const room = new Room(row.id, row.name, 'test-key', row);
    Object.assign(room.state, { autoRefill: false, ...state });
    rooms.push(room);
    return room;
  }

  function person(user = guest(++count)) {
    const sent = [];
    return { readyState: 1, user, bufferedAmount: 0, send(data) { sent.push(JSON.parse(data)); }, sent };
  }

  // What the room answers.
  async function suggest(room, ws, query, otherVersion) {
    ws.sent.length = 0;
    await room.handleMessage(ws, { type: 'SUGGEST_SONG', payload: { query, ...(otherVersion && { otherVersion }) } });
    assert.ok(ws.sent.length <= 1, 'one answer');
    return ws.sent[0];
  }

  // YouTube answers a search with this. Not one of its videos: the search lists those.
  const noSearch = (error) => Object.defineProperty(youtube, 'error', { value: error });

  const queued = (room) => room.state.queue.map((track) => [track.videoId, track.title]);

  it('gives way to the song from the artist when somebody searches for words, at no further search', async () => {
    youtube = { 1: NEEDED_ME, 2: UMBRELLA, 3: SOUND };
    for (const room of [load(), load()]) {
      assert.equal((await suggest(room, person(), 'needed me')).message, 'Added');
      assert.deepEqual(queued(room), [[id(3), 'Needed Me']]);
    }
    assert.deepEqual(searches.map(({ maxResults }) => maxResults), ['25']);
    assert.deepEqual(asked, [[1], [2, 3]], 'the second time the words are enough');
    assert.equal((await suggest(load(), person(), link(1), true)).message, 'Added');
    assert.deepEqual([searches.length, asked.length], [1, 2], 'and so is the link of the video');
  });

  it('gives way to nothing further down than words are meant for', async () => {
    // YouTube's first five are streams, and what comes after them is any video.
    const stream = item('needed me 24/7', 'A radio', PLAYS, { liveBroadcastContent: 'live' });
    youtube = { 1: stream, 2: stream, 3: stream, 4: stream, 5: stream, 6: SOUND };
    const room = load();
    assert.match((await suggest(room, person(), 'needed me')).message, /Livestreams/);
    assert.deepEqual(room.state.queue, []);
    assert.equal(db.getSearchTermVideo('needed me'), null);
  });

  it('gives way to the version somebody has asked for already, also when the words find only the video', async () => {
    youtube = { 1: NEEDED_ME };
    db.cacheSearchTerm(link(1), id(3));
    const room = load();
    const words = () => suggest(room, person(), 'needed me');
    assert.equal((await words()).code, 'AGE_RESTRICTED', 'YouTube does not know it any more');
    youtube[3] = SOUND;
    assert.equal((await words()).message, 'Added');
    assert.deepEqual(queued(room), [[id(3), 'Needed Me']]);
    assert.equal(searches.length, 1);
  });

  it('is turned away when the words find no other upload of the artist, or only one the host has banned', async () => {
    youtube = { 1: NEEDED_ME, 2: UMBRELLA };
    const answer = await suggest(load(), person(), 'needed me');
    assert.deepEqual([answer.type, answer.code, answer.otherVersionOf], ['error', 'AGE_RESTRICTED', link(1)]);

    // What one host has banned says nothing about the other rooms.
    db.forgetSearchTerm('needed me');
    youtube = { 1: NEEDED_ME, 2: item('Needed Me', 'Rihanna'), 3: SOUND };
    const room = load({ bannedVideos: [{ videoId: id(2) }] });
    assert.match((await suggest(room, person(), 'needed me')).message, /banned/);
    assert.deepEqual(room.state.queue, []);
    const open = load();
    await suggest(open, person(), 'needed me');
    assert.deepEqual(queued(open), [[id(2), 'Needed Me']]);
  });

  it('is turned away by its link, and whoever pasted that may have the other version at once', async () => {
    for (const [rules, code] of [[AGE_LIMIT, 'AGE_RESTRICTED'], [NO_PLAYER, 'NOT_EMBEDDABLE']]) {
      youtube = { 1: { ...NEEDED_ME, ...rules }, 2: UMBRELLA, 3: SOUND };
      const [room, ws] = [load(), person()];
      const refusal = await suggest(room, ws, `https://youtu.be/${id(1)}`);
      assert.deepEqual([refusal.type, refusal.code, refusal.otherVersionOf], ['error', code, link(1)]);
      assert.equal(searches.length, 0, 'nobody asked for a search yet');

      assert.equal((await suggest(room, ws, refusal.otherVersionOf, true)).message, 'Added');
      assert.deepEqual(queued(room), [[id(3), 'Needed Me']]);
      const [{ q, videoCategoryId, type, maxResults }] = searches;
      assert.deepEqual([q, videoCategoryId, type, maxResults], ['Rihanna Needed Me topic', '10', 'video', '25']);

      // One offer, one time: after that the usual five seconds hold again.
      assert.match((await suggest(room, ws, link(1), true)).message, /Please wait/);
      searches = [];
      db.forgetSearchTerm(link(1));
    }
  });

  it('has an offer for itself alone: another link waits its five seconds', async () => {
    youtube = { 1: NEEDED_ME, 2: { ...NEEDED_ME }, 3: SOUND };
    const [room, ws] = [load(), person()];
    assert.equal((await suggest(room, ws, link(1))).otherVersionOf, link(1));
    assert.match((await suggest(room, ws, link(2), true)).message, /Please wait/);
    assert.deepEqual([room.state.queue, searches], [[], []]);
  });

  it('takes no longer than a suggestion may, however many questions it puts to YouTube', async () => {
    youtube = { 1: NEEDED_ME, 3: SOUND };
    assert.equal((await suggest(load(), person(), link(1), true)).message, 'Added');
    // The look at the video, the search and the look at its hits share their time.
    assert.deepEqual([signals.length, new Set(signals).size], [4, 2]);
    assert.ok(signals.every((signal) => signal instanceof AbortSignal));
  });

  it('costs one search for everybody who wants the other version', async () => {
    youtube = { 1: NEEDED_ME, 3: SOUND };
    for (const room of [load(), load(), load()]) assert.equal((await suggest(room, person(), link(1), true)).message, 'Added');
    assert.equal(searches.length, 1);
    assert.equal((await suggest(load(), person(), link(1))).otherVersionOf, link(1), 'nobody gets it unasked');
  });

  it('costs one search as well when there is no other version', async () => {
    youtube = { 1: NEEDED_ME, 2: UMBRELLA };
    for (const room of [load(), load()]) {
      const answer = await suggest(room, person(), link(1), true);
      assert.deepEqual([answer.type, answer.code, answer.otherVersionOf], ['error', 'NO_OTHER_VERSION', undefined]);
      assert.deepEqual(room.state.queue, []);
    }
    assert.equal(searches.length, 1);
  });

  it('is the only kind with an offer: a video for kids, a stream or one that is no music has none, nor a search', async () => {
    const live = (rules) => item('Rihanna - Needed Me', 'RihannaVEVO', rules, { liveBroadcastContent: 'live' });
    youtube = {
      1: { ...NEEDED_ME, ...FOR_KIDS }, 2: live(PLAYS), 3: item('A trailer', 'A studio', AGE_LIMIT, { categoryId: '20' }),
      // YouTube shows these only on its own site as well.
      4: { ...NEEDED_ME, status: { embeddable: false, madeForKids: true } }, 5: live(AGE_LIMIT),
    };
    for (const n of [1, 2, 3, 4, 5]) {
      const answer = await suggest(load(), person(), link(n));
      assert.deepEqual([answer.type, answer.otherVersionOf], ['error', undefined]);
      assert.equal((await suggest(load(), person(), link(n), true)).code, 'NO_OTHER_VERSION');
    }
    assert.equal(searches.length, 0);
  });

  it('is the only kind that words give up for another upload, too', async () => {
    for (const [status, code] of [[{ madeForKids: true }, 'MADE_FOR_KIDS'], [{ embeddable: false, madeForKids: true }, 'NOT_EMBEDDABLE']]) {
      asked = [];
      youtube = { 1: { ...NEEDED_ME, ...PLAYS, status }, 3: SOUND };
      const room = load();
      const answer = await suggest(room, person(), 'needed me');
      assert.deepEqual([answer.code, answer.otherVersionOf], [code, undefined]);
      assert.deepEqual([room.state.queue, asked], [[], [[1]]]);
    }
  });

  it('comes itself if YouTube lets it play by now', async () => {
    youtube = { 1: { ...NEEDED_ME, ...PLAYS }, 3: SOUND };
    const room = load();
    assert.equal((await suggest(room, person(), link(1), true)).message, 'Added');
    assert.deepEqual(queued(room), [[id(1), 'Rihanna - Needed Me']]);
    assert.equal(searches.length, 0);
  });

  it('gets a new search once the other version found before may not play here either, or is gone', async () => {
    for (const later of [{ ...SOUND, ...AGE_LIMIT }, undefined]) {
      searches = [];
      db.cacheSearchTerm(link(1), id(2)); // found some time ago
      db.refuseVideo(id(2));
      youtube = { 1: NEEDED_ME, ...(later && { 2: later }), 3: SOUND };
      const answer = await suggest(load(), person(), `https://youtu.be/${id(1)}`, true);
      // The offer is for the link somebody has, not for a version they never saw.
      assert.deepEqual([answer.type, answer.otherVersionOf], ['error', later && link(1)]);
      assert.equal(searches.length, 0);
      const room = load();
      assert.equal((await suggest(room, person(), link(1), true)).message, 'Added');
      assert.deepEqual(queued(room), [[id(3), 'Needed Me']]);
      assert.equal(searches.length, 1);
      db.forgetSearchTerm(link(1));
    }
  });

  it('follows the rules of the channel with its other version', async () => {
    youtube = { 1: NEEDED_ME, 3: SOUND };
    assert.match((await suggest(load({ bannedVideos: [{ videoId: id(3) }] }), person(), link(1), true)).message, /banned/);
    assert.match((await suggest(load({ maxDuration: 60 }), person(), link(1), true)).message, /too long/);
    const room = load({ suggestionMode: 'manual' });
    assert.equal((await suggest(room, person(), link(1), true)).message, 'Submitted');
    assert.deepEqual(room.state.pendingSuggestions.map((track) => track.videoId), [id(3)]);
  });

  it('is not searched for on behalf of somebody with enough suggestions waiting', async () => {
    youtube = { 1: NEEDED_ME, 3: SOUND };
    const ws = person();
    const pendingSuggestions = Array.from({ length: 100 }, (_, n) => ({ id: `waiting${n}`, videoId: id(1000 + n), title: `Song ${n}`, suggestedBy: ws.user.id }));
    assert.match((await suggest(load({ suggestionMode: 'manual', pendingSuggestions }), ws, link(1), true)).message, /waiting/);
    assert.equal(searches.length, 0);
  });

  it('is no longer the business of whoever signed out, or of a room that is gone, during the search', async () => {
    youtube = { 1: NEEDED_ME, 3: SOUND };
    for (const query of ['needed me', link(1)]) {
      const [room, ws] = [load(), person()];
      onSearch = () => { ws.user = guest(999); };
      assert.equal((await suggest(room, ws, query, true)).code, 'IDENTITY_CHANGED');
      assert.deepEqual(room.state.queue, []);

      for (const term of [link(1), 'needed me']) db.forgetSearchTerm(term);
      const [closed, there] = [load(), person()];
      onSearch = () => closed.destroy();
      assert.equal(await suggest(closed, there, query, true), undefined);
      assert.deepEqual(closed.state.queue, []);
      for (const term of [link(1), 'needed me']) db.forgetSearchTerm(term);
    }
    // Nor is it theirs that the search has failed.
    const ws = person();
    onSearch = () => { ws.user = guest(999); throw new Error('down'); };
    assert.equal((await suggest(load(), ws, link(1), true)).code, 'IDENTITY_CHANGED');
  });

  it('is not their business during a question about videos either, and no search follows for them', async () => {
    youtube = { 3: SOUND };
    // Nothing is left to ask about the other version.
    await suggest(load(), person(), link(3));
    // The link: before the search, and once it is over. The words: once the
    // search is over, whether it has found the song or not.
    for (const [query, question, spent, other] of [[link(1), 1, 0, SOUND], [link(1), 2, 1, SOUND], ['needed me', 2, 1, SOUND], ['needed me', 2, 1, UMBRELLA]]) {
      youtube = { 1: NEEDED_ME, 3: other };
      for (const leaves of ['the person', 'the room']) {
        const [room, ws] = [load(), person()];
        [asked, searches] = [[], []];
        onLookup = () => {
          if (asked.length !== question) return;
          if (leaves === 'the room') room.destroy();
          else ws.user = guest(999);
        };
        assert.equal((await suggest(room, ws, query, true))?.code, leaves === 'the room' ? undefined : 'IDENTITY_CHANGED');
        assert.deepEqual([room.state.queue, searches.length], [[], spent], `${query}, ${question}, ${other.snippet.title}, ${leaves}`);
        for (const term of [link(1), 'needed me']) db.forgetSearchTerm(term);
      }
    }
  });

  it('stays without another version while YouTube does not answer, and that is not kept', async () => {
    const wanted = () => suggest(load(), person(), link(1), true);
    youtube = { 1: NEEDED_ME, 3: SOUND };
    onSearch = () => { throw new Error('down'); };
    assert.match((await wanted()).message, /could not verify/);
    onSearch = () => {};
    noSearch({ message: 'Backend Error', errors: [{ reason: 'backendError' }] });
    assert.match((await wanted()).message, /could not verify/);
    youtube = { 1: NEEDED_ME, 3: SOUND };
    // An error in place of the videos, first about this one, then about the hits.
    for (const question of [1, 2]) {
      asked = [];
      onLookup = () => (asked.length === question ? { message: 'Backend Error' } : undefined);
      assert.match((await wanted()).message, /could not verify/);
    }
    onLookup = () => {};
    // A search without a single hit is no answer about the song either.
    youtube = Object.defineProperty({}, 1, { value: NEEDED_ME });
    assert.equal((await wanted()).code, 'NO_OTHER_VERSION');
    youtube = { 1: NEEDED_ME, 3: SOUND };
    assert.equal((await wanted()).message, 'Added');

    // The words found it, but YouTube does not say what else they found.
    db.forgetSearchTerm(link(1));
    asked = [];
    onLookup = () => { if (asked.length === 2) throw new Error('down'); };
    const answer = await suggest(load(), person(), 'needed me');
    assert.deepEqual([answer.code, answer.otherVersionOf], ['AGE_RESTRICTED', link(1)]);
  });

  it('is offered to the host of a programme only for a music video, and to its guests not at all', async () => {
    youtube = { 1: NEEDED_ME, 2: { ...NEEDED_ME, ...NO_PLAYER }, 3: SOUND, 4: { ...NEEDED_ME, status: { embeddable: false, madeForKids: true } }, 5: item('A trailer', 'A studio', AGE_LIMIT, { categoryId: '20' }) };
    const room = load({}, 0);
    const [host, viewer] = [person({ ...OWNER }), person()];
    for (const ws of [host, viewer]) room.addClient(ws);
    const items = [1, 2, 3, 4, 5].map((n) => ({ videoId: id(n), start: 0, end: null }));
    await room.handleMessage(host, { type: 'PROGRAMME_SAVE', payload: { title: '', startsAt: Date.now() + 3_600_000, items } });
    await waitFor(() => room.state.programme?.checking === false, { what: 'the check of the plan' });
    assert.deepEqual(room.state.programme.items.map(({ status, mayHaveOther }) => [status, mayHaveOther]), [
      ['age_restricted', true], ['not_embeddable', true], ['ok', undefined], ['not_embeddable', undefined], ['age_restricted', undefined],
    ]);
    assert.doesNotMatch(JSON.stringify(viewer.sent), /mayHaveOther/);
    // An age limit that comes after the start leaves the entry in the block.
    const { items: [shown] } = guestProgramme({ phase: 'running', current: 0, items: [{ videoId: id(1), length: 60, status: 'age_restricted', mayHaveOther: true }] });
    assert.deepEqual(shown, { videoId: id(1), length: 60 });
  });

  it('is found for the programme as well, by its host alone', async () => {
    youtube = { 1: NEEDED_ME, 2: UMBRELLA, 3: SOUND, 4: item('Rihanna - Diamonds', 'RihannaVEVO', AGE_LIMIT) };
    const room = load({}, 0);
    const host = person({ ...OWNER });
    const items = [1, 2, 4].map((n) => ({ videoId: id(n), start: 10, end: 60 }));
    await room.handleMessage(host, { type: 'PROGRAMME_SAVE', payload: { title: '', startsAt: Date.now() + 3_600_000, items } });
    await waitFor(() => room.state.programme?.checking === false, { what: 'the check of the plan' });
    const planned = JSON.stringify(room.state.programme);
    const ask = async (ws, videoId) => {
      [ws.sent.length, asked] = [0, []];
      await room.handleMessage(ws, { type: 'PROGRAMME_OTHER_VERSION', payload: { videoId } });
      await new Promise(setImmediate);
      return ws.sent;
    };
    assert.deepEqual(await ask(host, id(1)), [{ type: 'OTHER_VERSION', payload: { of: id(1), videoId: id(3) } }]);
    assert.deepEqual([searches.length, asked], [1, [[1, 2, 3, 4]]], 'the plan knows the video already');
    assert.deepEqual([room.state.queue, JSON.stringify(room.state.programme)], [[], planned], 'the host decides what comes into the plan');

    const [{ payload }] = await ask(host, id(4));
    assert.deepEqual([payload.of, payload.videoId, payload.refusal.code], [id(4), undefined, 'NO_OTHER_VERSION']);
    assert.equal(searches.length, 2);

    // Not for a guest, not for a video that plays, not for one that is not in the plan.
    db.forgetSearchTerm(link(1));
    assert.deepEqual(await ask(person(), id(1)), []);
    for (const videoId of [id(2), id(5)]) assert.deepEqual(await ask(host, videoId), []);
    assert.deepEqual([searches.length, asked], [2, []]);
    assert.equal(OtherVersionPayload.safeParse({ videoId: 'no id' }).success, false);

    onSearch = () => { throw new Error('down'); };
    const [answer] = await ask(host, id(1));
    assert.match(answer.payload.refusal.message, /could not verify/);

    // The fourth search within seconds: the page asks again when it may.
    const [{ payload: { refusal } }] = await ask(host, id(1));
    assert.deepEqual([refusal.code, refusal.retryAfter > 0], ['SEARCH_RATE_LIMITED', true]);
    assert.doesNotMatch(refusal.message, /link/, 'a link is what the host has');
  });

  it('is no repeat of a song with the same name by somebody else', async () => {
    const ADELE = item('Hello', 'Adele - Topic');
    youtube = { 1: ADELE, 2: item('Hello', 'Lionel Richie - Topic'), 3: { ...ADELE }, 4: item('Hello', 'Some uploader'), 5: item('Hello', 'Another uploader') };
    const room = load({ duplicateCooldown: 5 });
    const answers = [];
    for (const n of [1, 2, 3, 4, 5]) answers.push((await suggest(room, person(), link(n))).message);
    assert.deepEqual(answers.map((message) => message === 'Added'), [true, true, false, true, false]);
    assert.match(answers[2], /recently played/);
  });

  // The last one: it spends the searches of the day.
  it('has to wait until tomorrow once the searches of the day are spent, and that is not kept either', async () => {
    youtube = { 1: NEEDED_ME, 3: SOUND };
    noSearch({ errors: [{ reason: 'quotaExceeded' }] });
    for (let i = 0; i < 2; i++) {
      const { code, message } = await suggest(load(), person(), link(1), true);
      assert.equal(code, 'SEARCH_PAUSED');
      assert.doesNotMatch(message, /link/, 'a link is what they have');
    }
    assert.equal(searches.length, 1, 'the second one does not reach YouTube');
    assert.equal(db.getSearchTermVideo(link(1)), null);
  });
});
