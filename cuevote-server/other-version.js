// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
//
// The same song in another upload, for a music video that YouTube shows only
// on its own site (video-rules.js): it has an age limit, or its owner allows
// no other player. Labels mostly give YouTube the recording a second time, as
// plain sound, and YouTube puts it on a channel it makes for the artist
// ("Rihanna - Topic"). That one has no pictures to limit, and it plays here.
//
// Nobody else's upload counts. A channel with the artist's name may be
// anybody's, and the artist's own has teasers under the name of the song.
//
// The title of a music video follows no rule, but that of the sound does: the
// song, and what kind of recording it is. So nothing here guesses what a video
// shows. It checks whether the video names the artist and the song of a sound,
// and whether that explains the whole title. A song can be missed. What is
// found has to be the right one.

const { isForKids, isLive, refusalOf } = require('./video-rules');

const MUSIC = '10'; // YouTube's category
const LONGEST = 120; // YouTube takes titles and names of up to 100 characters.
const MOST_NAMES = 12;

// Between the parts of a title: "Rihanna - Needed Me | ANTI", "Metallica: One",
// "Ado「うっせぇわ」". A hyphen within a word belongs to it: "Anti-Hero".
const BETWEEN_PARTS = / [-–—] ?| ?[-–—] |[–—]| ?\/\/ ?| ?[|｜•／] ?| [_/·~] | ?: | :|：|[「」『』【】"“”„«»]/;
// The same with single quotes, which are apostrophes as well: "aespa 'Next Level'".
const IN_QUOTES = /(^| )['‘](\S.*?) ?['’](?= |$)/;
// Between the names of several artists: "Lady Gaga, Bruno Mars".
const BETWEEN_NAMES = /( ?[,;&+×✕✖]\uFE0F? ?| (?:x|and|und|y|et|con|mit|vs\.?|pres\.?|presents|meets) )/i;
const BRACKETS = /[(（]([^)）]*)[)）]|[[［]([^\]］]*)[\]］]/g;
const MARK = '\u0001'; // stands around the number of a bracket
// Guests, producers and the album, up to the next part of the title.
const CREDITS = / (?:feat|ft|featuring|prod|from the (?:album|ep|film|movie))\b.*?(?= [-–—] | ?[|｜]|$)/gi;
const NOT_LATIN = /(?!\p{Script=Latin})\p{L}/u;

const setOf = (...lists) => new Set(lists.join(' ').split(' '));

// At the end of a title these describe the video, not the song.
const DESCRIBES = setOf('official oficial officiel officielle offiziell offizielles offizieller ufficiale resmi officiele oficjalny',
    'video videos videoclip videoclipe clip clipe klip klibi musikvideo teledysk mv audio lyric lyrics letra lyrical visualizer visualiser клип видео',
    'music promo full explicit uncensored censored unzensiert zensiert hd hq 4k 8k uhd');
// These leave the recording as it is: "(Radio Edit)", "- 2011 Remaster".
const SAME_RECORDING = setOf([...DESCRIBES].join(' '), 'remaster remastered digital clean dirty edited amended',
    'unrated uncut director directors radio single album original main short long mono stereo bonus track deluxe edition length soundtrack');
const VERSION = setOf('mix edit version versione versao ver cut take');
const SAYS_NOTHING = setOf('the a an of in at on by for to de da do la le les el los der die das den x y et con mit with vs pres presents meets');
// "2011 Remaster", but not "2011 Version", which may be sung again.
const WITH_YEAR = setOf('remaster remastered digital stereo mono edition mix');
// Every other kind of recording, or no song at all, in the words of several languages.
const KINDS = new Map(Object.entries({
    live: 'live vivo directo direct diretta concert concerto concierto konzert koncert canli unplugged session sessions show tour концерт концерте концерта живьем',
    acoustic: 'acoustic acustico acustica acoustique akustik akustisch stripped piano orchestra orchestral orchester philharmonic symphony symphonic strings acapella cappella',
    remix: 'remix remixes remixed rmx rework reworked bootleg mashup megamix medley flip vip dub club extended ремикс',
    speed: 'sped speed slowed reverb nightcore daycore chopped screwed 8d boosted',
    karaoke: 'karaoke instrumental instru playback backing',
    cover: 'cover covers covered tribute parody parodie parodia',
    again: 'demo rehearsal outtake alternate alternative remake rerecorded recorded loop',
    talk: 'reaction interview trailer teaser documentary commentary scenes making backstage snippet preview',
    album: 'fullalbum mixtape playlist compilation',
}).flatMap(([kind, all]) => all.split(' ').map((word) => [word, kind])));
// Without spaces between the words: "ライブ映像".
const KINDS_WITHIN = Object.entries({
    live: /ライブ|ライヴ|라이브|现场|現場|演唱[会會]/, acoustic: /アコースティック|어쿠스틱|ピアノ|弾き語り/,
    remix: /リミックス|리믹스/, karaoke: /カラオケ|노래방/, cover: /歌ってみた|커버|翻唱/,
});
// Brackets that begin like this name people or a film: "(with Dua Lipa)".
const NAMES_PEOPLE = setOf('feat ft featuring with from aus uit prod produced');
// These belong to the name of the song: "(Pt. II)", "- Interlude".
const COUNTED = setOf('part volume chapter episode act');
const ENDS_NAME = setOf('interlude intro outro skit reprise prelude'); // Every album has one: no song by itself.
const SPELLINGS = new Map(Object.entries({
    pt: 'part', parte: 'part', partie: 'part', teil: 'part', deel: 'part', часть: 'part', vol: 'volume', kapitel: 'chapter',
}));
const NUMBERS = new Map(Object.entries({ one: '1', i: '1', two: '2', ii: '2', three: '3', iii: '3', four: '4', iv: '4', five: '5', v: '5' }));
const LETTERS = { ß: 'ss', ı: 'i', ø: 'o', æ: 'ae', œ: 'oe', ł: 'l', đ: 'd' };
// Accents and vowel signs that many leave out. In Hindi, Thai or Japanese they
// make another word: those stay.
const LOOSE_MARKS = /[\u0300-\u036f\u0591-\u05c7\u064b-\u065f\u0670]/g;

// The words of a title or a name. "Ke$ha" is Kesha, "P!nk" is Pink, "Pt. II"
// is part 2, "&" says no more than "and", and a star stands for one letter
// that somebody hid: "F**k You".
function wordsOf(text) {
    const all = text.normalize('NFKD').replace(LOOSE_MARKS, '').normalize('NFC').toLowerCase()
        .replace(/[ßıøæœłđ]/g, (letter) => LETTERS[letter])
        .replace(/['’‘`´]/g, '')
        .replace(/\$(?=\p{L})|(?<=\p{L})\$/gu, 's')
        .replace(/(?<=\p{L})!(?=\p{L})/gu, 'i')
        .replace(/(^|\s)(\*+)([^*]+)\2(?=\s|$)/g, '$1$3') // "*Explicit*"
        .split(/[^\p{L}\p{N}\p{M}*]+/u)
        .map((word) => word.replace(/^\*+/, '').replace(/([^*])\*$/, '$1'))
        .filter(Boolean)
        .map((word) => SPELLINGS.get(word) || word);
    const plain = all
        .map((word, n) => (COUNTED.has(all[n - 1]) && NUMBERS.get(word)) || word)
        .filter((word) => !['and', 'und', 'n'].includes(word));
    return plain.length > 0 ? plain : all;
}

// Two names are the same if these are: "TikTok" and "Tik Tok" ...
const keyOf = (text, words = wordsOf(text)) => words.join('') || text.trim();
// ... and for artists also "The Prodigy" and "Prodigy".
const artistKey = (text, words) => keyOf(text, words).replace(/^the(?=.{3})/, '');

function same(a, b) {
    if (a === b) return true;
    if (a.length !== b.length || !(a.includes('*') || b.includes('*'))) return false;
    return [...a].every((letter, n) => letter === b[n] || letter === '*' || b[n] === '*');
}
const has = (words, word) => words.some((other) => same(word, other));

const isOtherScript = (word, text) => NOT_LATIN.test(word) !== NOT_LATIN.test(text);
// "周杰倫 Jay Chou" is one name in two scripts, "LOVE涙色" is not.
function byScript(text) {
    const runs = [];
    for (const word of text.split(' ')) {
        if (runs.length > 0 && !(/\p{L}/u.test(word) && isOtherScript(word, runs.at(-1)))) runs[runs.length - 1] += ` ${word}`;
        else runs.push(word);
    }
    return runs.length > 1 ? runs : [];
}

// Whose channel it is: "RihannaVEVO", "Rammstein Official".
const artistOf = (channel) => channel.slice(0, LONGEST).replace(/\s+/g, ' ')
    .replace(/ ?VEVO$/i, '').replace(/\b(?:official|oficial|offiziell|officiel|ufficiale)\b/gi, ' ').trim();

// What a text says about the recording: its `kinds`, and the words that `name`
// something, "Kygo" of "(Kygo Remix)". Whoever takes part names nothing.
function whatItSays(text) {
    const words = wordsOf(text);
    if (['prod', 'produced'].includes(words[0])) return { kinds: [], names: [], isVersion: false };
    const kinds = [
        ...words.map((word) => KINDS.get(word)), /\bfull (?:album|ep)\b/i.test(text) && 'album',
        ...KINDS_WITHIN.map(([kind, some]) => some.test(text.normalize('NFKC')) && kind),
    ].filter(Boolean);
    const withYear = words.some((word) => WITH_YEAR.has(word));
    const isName = (word) => ![KINDS, SAME_RECORDING, VERSION, SAYS_NOTHING].some((known) => known.has(word)) && !(withYear && /^(19|20)\d\d$/.test(word));
    return { kinds, names: NAMES_PEOPLE.has(words[0]) ? [] : words.filter(isName), isVersion: kinds.length > 0 || words.some((word) => VERSION.has(word)) };
}

// "Interlude" or "Part 2" behind the name of a song.
function belongsToName(text) {
    const words = wordsOf(text);
    return COUNTED.has(words[0]) ? words.length === 2 && /^\p{N}+$/u.test(words[1]) : words.length === 1 && ENDS_NAME.has(words[0]);
}

// Whether a bracket gives the name in another script: "HyunA(현아)".
function isNameToo(text, name) {
    return /\p{L}/u.test(text) && isOtherScript(text, name) && !whatItSays(text).isVersion;
}

const tidy = (title) => ` ${title.slice(0, LONGEST)} `.replace(/[\s\p{C}]+/gu, ' ').replace(/\((\p{L}{1,3})\)(?=\p{L})/gu, '$1'); // "(G)I-DLE"

// A title in its `parts`, "Rihanna" and "Needed Me", each perhaps with a second
// name in another script, and what else it `says`, in brackets or about guests.
function readTitle(title) {
    const says = [];
    const brackets = [];
    const pieces = tidy(title)
        .replace(BRACKETS, (_, round, square) => `${MARK}${brackets.push(round ?? square) - 1}${MARK} `)
        .replace(/\bM\/V\b/gi, 'MV')
        .replace(CREDITS, (credits) => {
            says.push(credits.replaceAll(MARK, ' '));
            // The brackets behind a guest are not about him.
            return ` ${credits.split(MARK).filter((_, n) => n % 2 === 1).map((n) => MARK + n + MARK).join(' ')} `;
        })
        .split(BETWEEN_PARTS).flatMap(function outOfQuotes(piece) {
            const quote = piece.match(IN_QUOTES);
            return quote ? [piece.slice(0, quote.index), quote[2], ...outOfQuotes(piece.slice(quote.index + quote[0].length))] : [piece];
        });
    const parts = [];
    for (const piece of pieces) {
        let text = '';
        const others = [];
        for (const [n, bit] of piece.split(MARK).entries()) {
            if (n % 2 === 0) { text += bit; continue; }
            const [first, ...more] = brackets[bit].split(/ [-–—] /);
            const before = text.match(/\p{L}(?=\P{L}*$)/u);
            if (belongsToName(first)) text += ` ${first} `;
            else if (before && isNameToo(first, before[0])) others.push(first);
            else says.push(first);
            says.push(...more);
        }
        text = text.trim();
        if (text === '') says.push(...others);
        else parts.push({ text, others });
    }
    // "Full Video: Tum Hi Ho | Arijit Singh", but also "Madonna - Music".
    const telling = parts.filter(({ text }) => !wordsOf(text).every((word) => DESCRIBES.has(word)));
    if (telling.length > 1) return { parts: telling, says };
    return { parts: parts.length > 0 ? parts : [{ text: title.trim(), others: [] }], says };
}

// "Needed Me Official Video" may be the song, or a name with a description
// behind it: every key it may go by, and what was cut off for it.
function keysOf(text) {
    const words = wordsOf(text);
    const keys = [{ key: keyOf(text, words), cut: '' }];
    for (let end = words.length - 1; end > 0; end--) {
        const word = words[end];
        if (!(DESCRIBES.has(word) || KINDS.has(word) || (word === 'song' && DESCRIBES.has(words[end - 1])))) break;
        keys.push({ key: words.slice(0, end).join(''), cut: words.slice(end).join(' ') });
    }
    return keys;
}

// Every artist that a part may name, alone or together, and the `rest` of it:
// "Tyler, The Creator" is one, "Lady Gaga, Bruno Mars" are two.
function artistsIn(text) {
    const pieces = text.split(BETWEEN_NAMES);
    const count = (pieces.length + 1) / 2;
    const names = [];
    for (let size = count; size > 0; size = count > MOST_NAMES && size > 1 ? 1 : size - 1) {
        for (let from = 0; from + size <= count; from++) {
            const run = pieces.slice(2 * from, 2 * (from + size) - 1).join('');
            const rest = [...pieces.slice(0, 2 * from), ' ', ...pieces.slice(2 * (from + size) - 1)].join('');
            for (const name of [run, ...byScript(run)]) names.push({ key: artistKey(name), rest });
        }
    }
    return names;
}

// What a video says: who may have made the song, and what it may be called.
function readVideo({ title, channelTitle }) {
    const { parts, says } = readTitle(title);
    const channel = artistOf(channelTitle || '');
    const artists = new Map();
    const songs = [];
    for (let from = 0; from < parts.length; from++) {
        // A name with quotes or a dash in it stands in several parts.
        for (let to = from; to < Math.min(parts.length, from + 4); to++) {
            const text = parts.slice(from, to + 1).map((part) => part.text).join(' ');
            const { others } = from === to ? parts[from] : { others: [] };
            for (const { key, rest } of from === to ? [text, ...others].flatMap(artistsIn) : [{ key: artistKey(text), rest: '' }]) {
                if (key && !artists.has(key)) artists.set(key, { from, to, rest });
            }
            const second = [...others, ...(from === to ? byScript(text) : [])].map((name) => ({ key: keyOf(name), cut: '' }));
            songs.push(...[...keysOf(text), ...second].map((song) => ({ ...song, from, to })));
        }
    }
    return {
        parts, says, artists, songs, words: wordsOf(title.slice(0, LONGEST)),
        channel: [channel, ...byScript(channel)].map((name) => artistKey(name)).filter(Boolean), channelWords: wordsOf(channel),
    };
}

// The song on a channel "… - Topic". YouTube writes under it who made it and
// what it is from: "Needed Me · Rihanna", "ANTI", "Producer: Mustard".
function readSound({ title, channelTitle, description = '' }) {
    const about = description.slice(0, 1000);
    const [, credits = ''] = about.match(/^Provided to YouTube by [^\n]*\n\s*([^\n]+)/) || [];
    const artist = channelTitle.replace(/ - Topic$/, '').slice(0, LONGEST);
    // "Needed Me - Live", "Umbrella (feat. JAY-Z)": the name comes first.
    const says = [];
    const [first, ...more] = tidy(title).replace(CREDITS, (all) => { says.push(all); return ' '; }).split(/ [-–—] /);
    const name = first.replace(BRACKETS, (_, round, square) => {
        const text = round ?? square;
        if (belongsToName(text)) return ` ${text} `;
        says.push(text);
        return ' ';
    });
    const names = [name, ...says.filter((text) => isNameToo(text, name))];
    return {
        artists: [...new Set([artist, ...credits.split(' · ').slice(1, MOST_NAMES)].map((one) => artistKey(one)))],
        keys: [...names, title.slice(0, LONGEST)].map((one) => keyOf(one)), says: [...says, ...more].filter((text) => !names.includes(text)),
        known: [...new Set(wordsOf(`${title.slice(0, LONGEST)} ${artist} ${about}`))],
    };
}

// "Rick Astley Never Gonna Give You Up", "Needed Me by Rihanna"
function withoutArtist(text, artist) {
    const words = wordsOf(text).slice(0, LONGEST / 2);
    const songs = [];
    for (let n = 1; n < words.length; n++) {
        if (artistKey('', words.slice(0, n)) === artist) songs.push(words.slice(n));
        if (artistKey('', words.slice(n)) === artist) songs.push(words.slice(0, words[n - 1] === 'by' ? n - 1 : n));
    }
    return songs.flatMap((song) => keysOf(song.join(' ')));
}

// How well the title of `video` fits the song of `sound`: whether the artist
// comes first, and how many words stay `open`. null if it is not the song.
function fitOf(video, sound) {
    for (const artist of sound.artists) {
        const isChannel = video.channel.includes(artist);
        // "椎名林檎 - 罪と罰" on the channel "Sheena Ringo"
        const isInOtherScript = isChannel && isOtherScript(video.parts[0].text, artist);
        let at = video.artists.get(artist) || (isInOtherScript && { from: 0, to: 0, rest: '' });
        if (at && at.to - at.from + 1 === video.parts.length) at = null; // "Black Sabbath" by Black Sabbath
        const songs = [
            ...(at || isChannel ? video.songs : []),
            ...video.parts.flatMap(({ text }, n) => withoutArtist(text, artist).map((song) => ({ ...song, from: n, to: n }))),
        ];
        for (const song of songs) {
            if ((at && song.from <= at.to && song.to >= at.from) || !has(sound.keys, song.key) || ENDS_NAME.has(song.key)) continue;
            // "Rihanna - Umbrella" by Rihanna is not "Rihanna" by somebody called Umbrella.
            if (!isChannel && video.channel.includes(artistKey(song.key, [song.key]))) continue;
            const open = openWords(video, sound, song, at);
            if (open) return { isArtistFirst: !at || at.from < song.from, open: open.length };
        }
    }
    return null;
}

// The words of the title that YouTube does not explain under the sound, or null
// if it is another recording, or probably another song: "Metallica - Master of
// Puppets - Battery" names the album of a song, or a song of the album.
function openWords(video, sound, song, at) {
    const isKnown = (word) => has(sound.known, word);
    if (at && !wordsOf(at.rest).every((word) => SAYS_NOTHING.has(word) || isKnown(word))) return null;

    const isIn = (n, place) => place && n >= place.from && n <= place.to;
    const rest = video.parts.map(({ text }, n) => ({ ...whatItSays(text), n })).filter(({ n }) => !isIn(n, song) && !isIn(n, at));
    const asked = [...rest, ...[...video.says, song.cut].map(whatItSays)];
    const given = sound.says.map(whatItSays);
    // A remix stays that remix, and nothing becomes one.
    const kinds = (all) => [...new Set(all.flatMap((one) => one.kinds))].sort().join();
    if (kinds(asked) !== kinds(given) || !given.every(({ names }) => names.every((word) => has(video.words, word)))) return null;

    const open = asked.flatMap(({ names, isVersion, n }) => names.filter((word) => !isKnown(word)).map((word) => ({ word, isVersion, n })));
    // Brackets may say anything, and so may what comes behind the song in
    // "Tum Hi Ho | Aashiqui 2 | Arijit Singh | Aditya Roy Kapur".
    const mayStay = ({ word, isVersion, n }) => !isVersion && (n === undefined || (at && song.to < at.from && song.to < n)
        || has(video.channelWords, word) || isOtherScript(word, song.key));
    return open.every(mayStay) ? open : null;
}

/**
 * Whether the song of a video that may not play here is worth looking for:
 * the `reason` goes with the pictures, and it is a song for people aged 16 and
 * over. `video` is an item of videos.list.
 */
function mayHaveOther(video, reason = refusalOf(video)) {
    return ['not_embeddable', 'age_restricted'].includes(reason) && video.snippet.categoryId === MUSIC && !isForKids(video) && !isLive(video);
}

/** What to search for to find the song of `video`: "Rihanna Needed Me". */
function songSearch({ snippet: { title, channelTitle } }) {
    const { parts, says } = readTitle(title);
    const artist = artistOf(channelTitle || '');
    const isAlone = parts.length === 1 && !artistKey(parts[0].text).includes(artistKey(artist));
    const kinds = says.filter((text) => whatItSays(text).kinds.length > 0);
    return [isAlone ? artist : '', ...parts.slice(0, 3).flatMap(({ text, others }) => [text, ...others]), ...kinds].join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * The one of `items` (of videos.list) that is the song of `video` as plain
 * sound and plays here, or null. Of several that fit as well, the first one
 * that no country is left out of: what is found serves every room.
 */
function otherVersion(video, items) {
    const asked = readVideo(video.snippet);
    const found = items
        .filter((item) => item.id !== video.id && / - Topic$/.test(item.snippet.channelTitle) && item.snippet.categoryId === MUSIC && !refusalOf(item))
        .map((item) => ({ item, fit: fitOf(asked, readSound(item.snippet)) }))
        .filter(({ fit }) => fit)
        .sort((a, b) => b.fit.isArtistFirst - a.fit.isArtistFirst || a.fit.open - b.fit.open);
    if (found.length === 0) return null;
    const { isArtistFirst, open } = found[0].fit;
    const best = found.filter(({ fit }) => fit.isArtistFirst === isArtistFirst && fit.open === open).map(({ item }) => item);
    return best.find((item) => !item.contentDetails.regionRestriction) || best[0];
}

module.exports = { MUSIC, mayHaveOther, otherVersion, songSearch };
