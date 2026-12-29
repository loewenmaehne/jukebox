// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert
//
// The same song in another upload, for a music video that YouTube shows only
// on its own site (video-rules.js): it has an age limit, or its owner allows
// no other player. Labels mostly give YouTube the recording a second time, as
// plain sound on a channel YouTube makes for the artist ("Rihanna - Topic").
// That one has no pictures to limit, and it plays here.
//
// Only an upload of the artist counts. Everybody else's is a cover, a lyric
// video of a fan, or somebody else's recording put up without asking.

const { isOtherRecording, splitTitle, tellingWords, words } = require('./apple-catalog');
const { refusalOf } = require('./video-rules');

const MUSIC = '10'; // YouTube's category
const SEPARATOR = /\s+[-–—]\s+|\s*:\s+/;
const BRACKETS = /\(([^)]*)\)|\[([^\]]*)\]/g;

// The words of a name, "by" left out: "3 a.m. by Eminem".
function nameWords(text) {
    const telling = tellingWords(text).filter((word) => word !== 'by');
    return telling.length > 0 ? telling : words(text);
}

// A title without what only describes the video. "Lloyd ft. Lil Wayne -
// Dedication To My Ex (Miss That) (Lyric Video)" is "Lloyd - Dedication To My Ex".
function plainTitle(title) {
    const plain = title
        .replace(BRACKETS, ' ')
        .replace(/\bM\/V\b/gi, ' ')
        .split(/\s\|\s/)[0]
        .replace(/\s(?:feat|ft|featuring|prod)\b.*?(?=\s[-–—]\s|$)/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    return plain || title;
}

// Whose channel it is: "RihannaVEVO", "Rammstein Official", "Rihanna - Topic".
function artistOf(channel) {
    return channel.split(' - ')[0].replace(/\s*VEVO$/i, '').replace(/\bofficial\b/gi, ' ').trim();
}

function isMusic(video) {
    return video.snippet.categoryId === MUSIC;
}

/**
 * Whether the song of a video that may not play here is worth looking for:
 * the `reason` (refusalOf) goes with the pictures. `video` is an item of
 * videos.list.
 */
function mayHaveOther(video, reason) {
    return isMusic(video) && ['not_embeddable', 'age_restricted'].includes(reason);
}

/** What to search for to find the song of `video`: "Rihanna Needed Me". */
function songSearch({ snippet: { title, channelTitle } }) {
    const parts = plainTitle(title).split(SEPARATOR);
    const artist = artistOf(channelTitle);
    // A title without the artist: "Needed Me" on the channel of Rihanna.
    const named = nameWords(parts.join(' ')).join('').includes(nameWords(artist).join(''));
    return (parts.length > 1 || named ? parts : [artist, ...parts]).join(' ');
}

/**
 * The first of `items` (of videos.list) that is the song of `video`, comes
 * from the artist and plays here, or null.
 */
function otherVersion(video, items) {
    const { title, channelTitle } = video.snippet;
    const plain = plainTitle(title);
    const artist = nameWords(artistOf(channelTitle));
    // The song is what stands next to the artist's name, before or after it.
    // On a label's channel neither part is the channel's name: "Artist - Song".
    const parts = plain.split(SEPARATOR).map(nameWords);
    const others = parts.filter((part) => part.join('') !== artist.join(''));
    const song = (others.length > 0 && others.length < parts.length ? others : parts.slice(parts.length > 1 ? 1 : 0)).flat();
    // Or in brackets, as a second name: "뚜두뚜두 (DDU-DU DDU-DU)". Not what
    // only describes the video there, nor the artist.
    const second = [...title.matchAll(BRACKETS)]
        .map(([, round, square]) => tellingWords(round || square))
        .filter((name) => !name.every((word) => artist.includes(word)));
    const songs = [song, ...second].filter((name) => name.length > 0);
    const names = ` ${[...nameWords(plain), '|', ...artist].join(' ')} `;
    const asked = new Set(words(title));

    return items.find((item) => {
        if (item.id === video.id || !isMusic(item) || refusalOf(item)) return false;
        const by = nameWords(artistOf(item.snippet.channelTitle));
        const called = nameWords(item.snippet.title);
        const { base } = splitTitle(plainTitle(item.snippet.title));
        return by.length > 0 && (names.includes(` ${by.join(' ')} `) || by.join('') === artist.join(''))
            && songs.some((name) => name.every((word) => called.includes(word) || by.includes(word)))
            // "Closer To God" is not "Closer".
            && nameWords(base.join(' ')).every((word) => asked.has(word) || by.includes(word))
            && !isOtherRecording(item.snippet.title, asked);
    }) || null;
}

module.exports = { MUSIC, mayHaveOther, otherVersion, songSearch };
