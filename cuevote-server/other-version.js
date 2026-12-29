// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
//
// The same song in another upload, for a music video that YouTube shows only
// on its own site (video-rules.js): it has an age limit, or its owner allows
// no other player. Labels mostly give YouTube the recording a second time, as
// plain sound on a channel YouTube makes for the artist ("Rihanna - Topic").
// That one has no pictures to limit, and it plays here.
//
// Only the same recording on a channel of the artist counts. Everybody else's
// is a cover, a lyric video of a fan, or somebody else's recording put up
// without asking. Titles follow no rule, so a song can be missed. What is
// found has to be the right one.

const { words } = require('./apple-catalog');
const { isForKids, isLive, refusalOf } = require('./video-rules');

const MUSIC = '10'; // YouTube's category

// Between the parts of a title: "Rihanna - Needed Me | ANTI", "Metallica: One",
// "Ado「うっせぇわ」". A hyphen within a word belongs to it: "Anti-Hero".
const BETWEEN_PARTS = /\s+[-–—]\s*|\s*[-–—]\s+|[–—]|\s*\/\/\s*|\s*[|｜•／]\s*|\s+[_/]\s+|\s*[:：]\s+|\s+:\s*|[「」『』【】]/;
// Between the names of several artists: "Lady Gaga, Bruno Mars".
const BETWEEN_NAMES = /(\s*[,;&+×✕✖]\uFE0F?\s*|\s+(?:x|and|und|y|et|con|mit|vs\.?|pres\.?|presents|meets)\s+)/i;
const BRACKETS = /[(（]([^)）]*)[)）]|[[［]([^\]］]*)[\]］]/g;
// Guests and producers, up to the next part of the title.
const GUESTS = /\s(?:feat|ft|featuring|prod)\b.*?(?=\s+[-–—]\s|\s*[|｜]|$)/gi;
const NOT_LATIN = /(?!\p{Script=Latin})\p{L}/u;
const AFTER_NOT_LATIN = /(?!\p{Script=Latin})\p{L}[\s'"‘’“”]*$/u;
const BY_SCRIPT = /\P{L}*\p{Script=Latin}(?:\P{L}|\p{Script=Latin})*|\P{L}*(?!\p{Script=Latin})\p{L}(?:\P{L}|(?!\p{Script=Latin})\p{L})*/gu;

// At the end of a title these describe the video, not the song.
const DESCRIBES = new Set([
    'official', 'oficial', 'officiel', 'officielle', 'offizielles', 'ufficiale', 'full', 'explicit', 'uncensored',
    'video', 'videoclip', 'videoclipe', 'clip', 'music', 'musikvideo', 'mv', 'audio', 'lyric', 'visualizer',
    'hd', '4k', 'uhd',
]);
// In brackets these leave the recording as it is, too: "(Radio Edit)",
// "(Bonus Track)", "[Explicit Album Version]".
const SAME_RECORDING = new Set([
    ...DESCRIBES, 'remaster', 'remastered', 'clean', 'edited', 'amended', 'directors',
    'radio', 'single', 'album', 'original', 'main', 'short', 'mono', 'stereo', 'edit', 'version', 'ver', 'mix',
    'bonus', 'track', 'deluxe', 'edition', 'length', 'soundtrack',
]);
// These name another one, or no song at all.
const OTHER_RECORDING = new Set([
    'remix', 'rmx', 'live', 'acoustic', 'unplugged', 'demo', 'sped', 'slowed', 'reverb', 'nightcore', 'karaoke',
    'instrumental', 'cover', 'mashup', 'medley', 'megamix', 'bootleg', 'piano', 'orchestral', 'stripped', 'parody',
    'tribute', 'reaction', 'interview', 'trailer', 'teaser', 'documentary', 'commentary', 'scenes', 'making',
]);
// Brackets that begin like this name people or a film: "(with Dua Lipa)".
const CREDIT = new Set(['feat', 'ft', 'featuring', 'with', 'from', 'prod', 'aus', 'uit']);
const NUMBERS = { one: '1', i: '1', two: '2', ii: '2', three: '3', iii: '3', four: '4', iv: '4' };
// Stands for the letters somebody hid: "F**k You". No title has it.
const HIDDEN = 'ⴰ';

// The words of a title or a name. "Ke$ha" is Kesha, "P!nk" is Pink, "Pt. II"
// is part 2, and "&" says no more than "and".
function plainWords(text) {
    const all = words(text
        .replace(/ß/g, 'ss').replace(/ı/g, 'i')
        .replace(/\$(?=\p{L})|(?<=\p{L})\$/gu, 's')
        .replace(/(?<=\p{L})!(?=\p{L})/gu, 'i')
        .replace(/(?<=\p{L})\*+|\*+(?=\p{L})/gu, (stars) => HIDDEN.repeat(stars.length)));
    const plain = all
        .map((word, n) => (['pt', 'teil'].includes(word) ? 'part' : (['part', 'pt', 'teil'].includes(all[n - 1]) && NUMBERS[word]) || word))
        .filter((word) => word !== 'and' && word !== 'und');
    return plain.length > 0 ? plain : all;
}

// The same for "The Prodigy" and "Prodigy", "TheWeeknd" and "The Weeknd".
function nameKey(name) {
    return plainWords(name).join('').replace(/^the(?=.{3})/, '') || name.trim();
}

const byScript = (text) => {
    const runs = text.match(BY_SCRIPT) || [];
    return runs.length > 1 ? runs : [];
};

// Every artist a text names, alone and together: "Tyler, The Creator" is one,
// "Lady Gaga, Bruno Mars" are two, "周杰倫 Jay Chou" is one in two scripts.
function namesIn(text) {
    const pieces = text.split(BETWEEN_NAMES);
    const names = new Set();
    for (let from = 0; from < pieces.length; from += 2) {
        for (let to = from; to < pieces.length; to += 2) {
            const run = pieces.slice(from, to + 1).join('');
            for (const name of [run, ...byScript(run)]) names.add(nameKey(name));
        }
    }
    names.delete('');
    return names;
}

// "Needed Me Official Video" without what describes the video.
function withoutTail(text) {
    for (let left = text.trim(); ; ) {
        const [, rest, last] = left.match(/^(.*\S)\s+([\p{L}\p{N}]+)[\s.]*$/u) || [];
        if (!rest || !plainWords(last).every((word) => DESCRIBES.has(word))) return left;
        left = rest;
    }
}

// "aespa 'Next Level'": the song in quotes after its artist.
function outOfQuotes(text) {
    const [, before, song] = text.match(/^(.*?)["“„«]([^"“”„«»]+)["”“»]$/) || text.match(/^(|.*?\s)['‘]([^'‘’]*(?:['’](?=\S)[^'‘’]*)*)['’]$/) || [];
    return song ? [before, song] : [text];
}

// A title in its parts, "Rihanna" and "Needed Me", and what stood in brackets.
function readTitle(title) {
    const groups = [];
    const bare = title
        .replace(/\((\p{L}{1,3})\)(?=\p{L})/gu, '$1') // "(G)I-DLE"
        .replace(BRACKETS, (group, round, square, at) => {
            const text = round ?? square;
            const about = plainWords(text);
            groups.push(about);
            // The same name in another script stays: "뚜두뚜두 (DDU-DU DDU-DU)",
            // but not "前前前世 (movie ver.)".
            const second = NOT_LATIN.test(text) !== AFTER_NOT_LATIN.test(title.slice(0, at))
                && !about.some((word) => SAME_RECORDING.has(word) || OTHER_RECORDING.has(word));
            return second ? ` ${text} ` : ' ';
        })
        .replace(/\bM\/V\b/gi, 'MV')
        .replace(GUESTS, ' ');
    const parts = bare.split(BETWEEN_PARTS).map(withoutTail).flatMap(outOfQuotes)
        .map((part) => part.trim()).filter((part) => part !== '');
    // "Full Video: Tum Hi Ho | Arijit Singh". But "Music" is a song, too.
    const telling = parts.filter((part) => !plainWords(part).every((word) => DESCRIBES.has(word)));
    if (telling.length > 1) return { parts: telling, groups };
    return { parts: parts.length > 0 ? parts : [title], groups };
}

// What a title calls the song of an artist, who may have a name in each of two
// scripts, and what else it says about it.
function readSong({ parts, groups }, artist) {
    const isArtist = (part) => artist.some((name) => namesIn(part).has(name));
    // The first part that does not name the artist: "Artist - Song", "Song | Artist".
    const song = parts.find((part) => !isArtist(part)) ?? parts.at(-1) ?? '';
    const names = new Set([song, ...byScript(song)].map((name) => plainWords(withoutTail(name)).join(' ')));
    // "Rick Astley Never Gonna Give You Up", "Needed Me by Rihanna".
    const all = plainWords(song);
    for (let n = 1; n < all.length; n++) {
        if (artist.includes(nameKey(all.slice(0, n).join(' ')))) names.add(all.slice(n).join(' '));
        if (artist.includes(nameKey(all.slice(n).join(' ')))) names.add(all.slice(0, all[n - 1] === 'by' ? n - 1 : n).join(' '));
    }
    names.delete('');
    const more = parts.filter((part) => part !== song && !isArtist(part)).map(plainWords);
    return { names: [...names], more: [...groups, ...more].filter((group) => !CREDIT.has(group[0])).flat() };
}

function sameSong(a, b) {
    if (a === b) return true;
    const [hidden, other] = a.includes(HIDDEN) ? [a, b] : [b, a];
    return hidden.includes(HIDDEN) && new RegExp(`^${hidden.replace(new RegExp(`${HIDDEN}+`, 'g'), '.{1,5}')}$`, 'u').test(other);
}

// Whose channel it is: "RihannaVEVO", "Rammstein Official", "Rihanna - Topic".
// Any other word makes it somebody else's: "Rihanna Karaoke".
function artistOf(channel) {
    return channel.replace(/\s+-\s+Topic$/, '').replace(/\s*VEVO$/i, '').replace(/\bofficial\b/gi, ' ').trim();
}

const isMusic = (video) => video.snippet.categoryId === MUSIC;

/**
 * Whether the song of a video that may not play here is worth looking for:
 * the `reason` goes with the pictures, and it is a song for people aged 16 and
 * over. `video` is an item of videos.list.
 */
function mayHaveOther(video, reason = refusalOf(video)) {
    return ['not_embeddable', 'age_restricted'].includes(reason) && isMusic(video) && !isForKids(video) && !isLive(video);
}

/** What to search for to find the song of `video`: "Rihanna Needed Me". */
function songSearch({ snippet: { title, channelTitle } }) {
    const { parts } = readTitle(title);
    const artist = artistOf(channelTitle);
    const named = parts.find((part) => namesIn(part).has(nameKey(artist)));
    if (named && parts.length > 1) return `${named} ${parts.find((part) => part !== named)}`;
    // "Needed Me" on the channel of Rihanna, but not "Needed Me by Rihanna".
    const alone = parts.length === 1 && !/\sby\s/i.test(parts[0]) && !nameKey(parts[0]).includes(nameKey(artist));
    return (alone ? [artist, ...parts] : parts.slice(0, 3)).join(' ');
}

/**
 * The one of `items` (of videos.list) that is the song of `video`, comes from
 * the artist and plays here, or null. The first, but rather one that no
 * country is left out of: what is found serves every room.
 */
function otherVersion(video, items) {
    const { title, channelTitle } = video.snippet;
    const read = readTitle(title);
    const asked = new Set(plainWords(title));
    // The channel is the artist's if the title names it, or nobody. Else it is
    // a label's or a fan's, and the artist is in the title.
    const channel = [artistOf(channelTitle), ...byScript(artistOf(channelTitle))].map(nameKey);
    const own = read.parts.find((part) => channel.some((name) => namesIn(part).has(name)));
    const artists = new Set((own ? [own] : read.parts).flatMap((part) => [...namesIn(part)]));
    if (own || read.parts.length === 1) channel.forEach((name) => artists.add(name));
    // "Needed Me by Rihanna".
    const [, maker] = (read.parts.length === 1 && read.parts[0].match(/\sby\s+(\S.*)$/i)) || [];
    if (maker) artists.add(nameKey(maker));

    const matches = items.filter((item) => {
        if (item.id === video.id || !isMusic(item) || refusalOf(item)) return false;
        const by = nameKey(artistOf(item.snippet.channelTitle));
        const madeByYouTube = /\s-\sTopic$/.test(item.snippet.channelTitle);
        if (!artists.has(by) && !(madeByYouTube && channel.includes(by))) return false;

        const artist = channel.includes(by) ? channel : [by];
        const wanted = readSong(read, artist);
        const found = readSong(readTitle(item.snippet.title), artist);
        // A remix stays a remix, and nothing becomes one.
        const kinds = wanted.more.filter((word) => OTHER_RECORDING.has(word));
        return wanted.names.some((name) => found.names.some((other) => sameSong(name, other)))
            && kinds.every((word) => found.more.includes(word))
            && found.more.every((word) => (OTHER_RECORDING.has(word) ? kinds.includes(word)
                : asked.has(word) || SAME_RECORDING.has(word) || /^(19|20)\d\d$/.test(word)));
    });
    return matches.find((item) => !item.contentDetails.regionRestriction) || matches[0] || null;
}

module.exports = { MUSIC, mayHaveOther, otherVersion, songSearch };
