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
const MOST = 12; // parts of a title, and artists of a sound

// Between the parts of a title: "Rihanna - Needed Me | ANTI", "Metallica: One",
// "Ado「うっせぇわ」". A hyphen within a word belongs to it: "Anti-Hero".
const BETWEEN_PARTS = / [-–—] ?| ?[-–—] |[–—]| ?\/\/ ?| ?[|｜•／] ?| [_/·~] | ?: | :|：|[「」『』【】"“”„«»]/;
// The same with single quotes, which are apostrophes as well: "aespa 'Next Level'".
const IN_QUOTES = /(^| )['‘](\S.*?) ?['’](?= |$)/;
// Between the names of several artists: "Lady Gaga, Bruno Mars".
const BETWEEN_NAMES = /( ?[,;&+×✕✖]\uFE0F? ?| (?:x|and|und|y|et|con|mit|vs\.?|pres\.?|presents|meets) )/i;
const BRACKETS = /[(（]([^)）]*)[)）]|[[［]([^\]］]*)[\]］]/g;
const MARK = '\u0001'; // stands around the number of a bracket
// Guests, makers and the album, up to the next part of the title.
const CREDITS = / (?:feat|ft|featuring|prod|shot by|dir\.? by|directed by|from the (?:album|ep|film|movie))\b.*?(?= [-–—] | ?[|｜]|$)/gi;
const MADE_BY = /^\s*(?:prod|produced|shot by|dir\.? by|directed by)\b/i;
const NOT_LATIN = /(?!\p{Script=Latin})\p{L}/u;

const setOf = (...lists) => new Set(lists.join(' ').split(' '));

// Whoever sings a cover, or a song on a show, hardly has these in the title.
const OFFICIAL = setOf('official oficial officiel officielle offiziell offizielles offizieller ufficiale resmi officiele oficjalny',
    'video videos videoclip videoclipe clip clipe klip klibi musikvideo teledysk mv audio lyric lyrics letra lyrical visualizer visualiser клип клипа видео wshh kondzilla');
// At the end of a title these describe the video, not the song.
const DESCRIBES = setOf([...OFFICIAL].join(' '),
    'music promo full explicit uncensored censored unzensiert zensiert hd hq 4k 8k uhd 1080p 60fps exclusive премьера трека');
// These leave the recording as it is: "(Radio Edit)", "- 2011 Remaster".
const SAME_RECORDING = setOf([...DESCRIBES].join(' '), 'remaster remastered digital clean dirty edited amended',
    'unrated uncut director directors radio single album original main short long mono stereo bonus track deluxe edition length soundtrack',
    'albumversion singleversion radioversion');
const VERSION = setOf('mix edit version versione versao versie versjon versio versiyon verze wersja ver cut take size версия версія');
const isVersionWord = (word) => VERSION.has(word) || word.endsWith('version'); // "Klavierversion"
const SAYS_NOTHING = setOf('the a an of in at on by for to de da do la le les el los en ao dal der die das den x y et con mit with vs pres presents meets',
    'from aus uit feat ft featuring');
// "2011 Remaster", but not "2011 Version", which may be sung again.
const WITH_YEAR = setOf('remaster remastered digital stereo mono edition mix');
// Every other kind of recording, or no song at all, in the words of several
// languages as wordsOf() leaves them: "живой" without the sign on its last letter.
const KINDS = new Map(Object.entries({
    live: 'live vivo directo direct diretta concert concerto concierto konzert koncert konser konseri konsert konsertti canli session sessions show tour'
        + ' fancam liveauftritt liveaufnahme liveperformance livestream mitschnitt konzertmitschnitt zywo nazivo uzivo naziv zive livena eloben концерт концерте концерта живьем вживую живои живо наживо уживо'
        + ' ζωντανα συναυλια لايف مباشر حفلة לייב הופעה लाइव',
    acoustic: 'acoustic acustico acustica acoustique acustic akustik akustisch akustisk akusticky akustyczna akustycznie akoestisch akustinen akusticno akusztikus stripped акустика акустическая акустична',
    unplugged: 'unplugged', piano: 'piano klavier', orchestra: 'orchestra orchestral orchester philharmonic symphony symphonic sinfonico strings choir', voices: 'acapella cappella capella capela vocal vocals',
    remix: 'remix remixes remixed rmx rework reworked refix bootleg flip vip hardstyle techno lofi ремикс ремікс ريمكس רמיקס रीमिक्स', medley: 'mashup megamix medley',
    extended: 'extended', club: 'club', dub: 'dub',
    fast: 'sped speed nightcore', slow: 'slowed reverb daycore chopped screwed', effects: '8d boosted',
    karaoke: 'karaoke singalong instrumental instrumentale strumentale enstrumantal instru inst playback backing pista караоке минус минусовка καραοκε كاريوكي קריוקי',
    cover: 'cover covers covered tribute parody parodie parodia obrada кавер кавър كوفر קאבר',
    demo: 'demo rehearsal outtake outtakes', alternate: 'alternate alternative', again: 'remake rerecorded rerecording recorded reimagined revisited neuaufnahme', loop: 'loop',
    talk: 'audition auditions reaction interview trailer teaser documentary commentary scenes making backstage snippet preview',
    album: 'fullalbum fullep mixtape playlist compilation',
}).flatMap(([kind, all]) => all.split(' ').map((word) => [word, kind])));
for (const word of [...DESCRIBES, ...VERSION, ...KINDS.keys()]) KINDS.set(`live${word}`, 'live'); // "Livevideo"
// Some languages put no spaces between the words, "ライブ映像" and "官方MV": these
// are found within others, and read as what they mean.
const WITHIN = Object.entries({
    official: /官方|公式|공식/g, lyrics: /歌[詞词](?:付き)?|가사/g, video: /ミュージックビデオ|뮤직비디오|뮤비/g,
    full: /完整版?|フル(?:バージョン|ヴァージョン|サイズ)|풀(?:버전|버젼)/g, version: /版|バージョン|ヴァージョン|버전|버젼/g,
    live: /(?<!ド)ライ[ブヴ]|コンサート|라이브|콘서트|직캠|现场|現場|演唱[会會]|แสดงสด|คอนเสิร์ต/g, acoustic: /アコースティック|어쿠스틱|弾き語り|[弹彈]唱/g,
    unplugged: /不插[电電]/g, piano: /ピアノ|피아노|[钢鋼]琴/g, orchestra: /オーケストラ|오케스트라/g, acapella: /アカペラ|아카펠라/g, remix: /リミックス|리믹스|混音|รีมิกซ์/g,
    karaoke: /カラオケ|オフボーカル|インスト|노래방|반주|연주곡|伴奏|卡拉ok|คาราโอเกะ/g, cover: /歌ってみた|弾いてみた|(?<!ス)カバー|(?<!스)커버|翻唱/g,
});
// Brackets that begin like this name whoever takes part, "(with Dua Lipa)", ...
const GUESTS = setOf('feat ft featuring with');
// ... or what the song is from: '(From "Aashiqui 2")'.
const SOURCES = setOf('from aus uit');
// In the title of a sound these say who it is sung for: "アイドル (English)".
const LANGUAGES = setOf('english spanish espanol german deutsch french francais italian italiano portuguese portugues japanese korean chinese mandarin cantonese russian');
// These belong to the name of the song: "(Pt. II)", "- Interlude".
const COUNTED = setOf('part volume chapter episode act');
const ENDS_NAME = setOf('interlude intro outro skit reprise prelude'); // Every album has one: no song by itself.
const SPELLINGS = new Map(Object.entries({
    pt: 'part', parte: 'part', partie: 'part', teil: 'part', deel: 'part', часть: 'part', vol: 'volume', kapitel: 'chapter',
}));
const NUMBERS = new Map(Object.entries({ one: '1', i: '1', two: '2', ii: '2', three: '3', iii: '3', four: '4', iv: '4', five: '5', v: '5' }));
// Between the words of a text, also where another script begins: "LIVE映像".
const BETWEEN_WORDS = /[^\p{L}\p{N}\p{M}*]+|(?<=\p{Script=Latin})(?=(?!\p{Script=Latin})\p{L})|(?<=(?!\p{Script=Latin})\p{L}\p{M}*)(?=\p{Script=Latin})/u;
const LETTERS = { ß: 'ss', ı: 'i', ø: 'o', æ: 'ae', œ: 'oe', ł: 'l', đ: 'd' };
// Accents and vowel signs that many leave out. In Hindi, Thai or Japanese they
// make another word: those stay.
const LOOSE_MARKS = /[\u0300-\u036f\u0591-\u05c7\u064b-\u065f\u0670]/g;

// The words of a title or a name. "Ke$ha" is Kesha, "P!nk" is Pink, "Pt. II"
// is part 2, "&" says no more than "and", and a star stands for one letter
// that somebody hid: "F**k You".
function wordsOf(text) {
    const small = text.normalize('NFKD').replace(LOOSE_MARKS, '').normalize('NFC').toLowerCase();
    const all = (NOT_LATIN.test(small) ? WITHIN.reduce((said, [word, some]) => said.replace(some, ` ${word} `), small) : small)
        .replace(/[ßıøæœłđ]/g, (letter) => LETTERS[letter])
        .replace(/['’‘`´]/g, '')
        .replace(/\$(?=\p{L})|(?<=\p{L})\$/gu, 's')
        .replace(/(?<=\p{L})!(?=\p{L})/gu, 'i')
        .replace(/(^|\s)(\*+)([^*]+)\2(?=\s|$)/g, '$1$3') // "**Official Video**"
        .split(BETWEEN_WORDS)
        .map((word) => word.replace(/^\*+/, '').replace(/([^*])\*$/, '$1'))
        .filter(Boolean)
        .map((word) => SPELLINGS.get(word) || word);
    return all
        .map((word, n) => (COUNTED.has(all[n - 1]) && NUMBERS.get(word)) || word)
        .filter((word) => !['and', 'und', 'n'].includes(word));
}

// Two names are the same if these are: "TikTok" and "Tik Tok" ...
const keyOf = (text, words = wordsOf(text)) => words.join('') || text.replaceAll('*', '').trim();
// ... and for artists also "The Prodigy" and "Prodigy".
const artistKey = (text, words) => keyOf(text, words).replace(/^the(?=.{3})/, '');

function same(a, b) {
    if (a === b) return true;
    if (a.length !== b.length || !(a.includes('*') || b.includes('*'))) return false;
    return [...a].every((letter, n) => letter === b[n] || letter === '*' || b[n] === '*');
}
const has = (words, word) => words.some((other) => same(word, other));

const isOtherScript = (word, text) => NOT_LATIN.test(word) !== NOT_LATIN.test(text);
// "周杰倫 Jay Chou" is one name in two scripts. "LOVE涙色" is not, and neither
// are "アイドル LIVE", "アイドル Part 2" and "Кино & Rihanna".
function byScript(text) {
    const runs = [];
    for (const word of text.split(' ')) {
        if (runs.length > 0 && !(/\p{L}/u.test(word) && isOtherScript(word, runs.at(-1)))) runs[runs.length - 1] += ` ${word}`;
        else runs.push(word);
    }
    const isOneName = runs.length > 1 && !BETWEEN_NAMES.test(text) && !runs.some((run) => whatItSays(run).isVersion || belongsToName(run));
    return isOneName ? runs : [];
}

// Whose channel it is: "RihannaVEVO", "Rammstein Official", "Rihanna - Topic".
const artistOf = (channel) => channel.slice(0, LONGEST)
    .replace(/ - Topic$/, '').replace(/ ?VEVO$/i, '').replace(/\b(?:official|oficial|offiziell|officiel|ufficiale)\b/gi, ' ').trim();

const isYear = (word) => /^(19|20)\d\d$/.test(word);
// What a text says about the recording, in its `words`: its `kinds`, the `names`
// in it, "Kygo" of "(Kygo Remix)", and the names of each of its `guests`.
function whatItSays(text) {
    const words = MADE_BY.test(text) ? [] : wordsOf(text);
    // "Mash-Up", "Full Album", but not "(Inst.)" in "Meet Me in St. Louis"
    const pairs = words.slice(1).map((word, n) => (SAYS_NOTHING.has(words[n]) ? '' : words[n] + word));
    const kinds = [...words, ...pairs].flatMap((word) => KINDS.get(word) || []);
    const withYear = words.some((word) => WITH_YEAR.has(word));
    const isName = (word) => ![KINDS, SAME_RECORDING, VERSION, SAYS_NOTHING].some((known) => known.has(word)) && !(withYear && isYear(word));
    const isGuest = GUESTS.has(words[0]);
    const names = isGuest ? [] : words.filter(isName);
    const guests = isGuest ? text.split(BETWEEN_NAMES).map((guest) => wordsOf(guest).filter(isName)).filter((guest) => guest.length > 0) : [];
    return {
        words, kinds, names, guests, isSource: SOURCES.has(words[0]),
        // "(Glastonbury 2017)" is another take.
        isVersion: kinds.length > 0 || words.some(isVersionWord) || (names.some(isYear) && !names.every(isYear)),
    };
}
const kindsOf = (all) => [...new Set(all.flatMap(({ kinds }) => kinds))].sort().join();

// "Interlude" or "Part 2" behind the name of a song, also with more behind it.
function belongsToName(text) {
    const [first, second] = wordsOf(text);
    return ENDS_NAME.has(first) || (COUNTED.has(first) && /^\p{N}+$/u.test(second));
}

// Whether a bracket gives the name in another script: "HyunA(현아)", and not a
// guest, "(feat. ALi)", or what kind of upload it is.
function isNameToo(text, name) {
    if (!isOtherScript(text, name)) return false;
    const { names, isVersion, isSource } = whatItSays(text);
    return /\p{L}/u.test(names.join('')) && !names.every((word) => LANGUAGES.has(word)) && !isVersion && !isSource;
}

const tidy = (title) => ` ${title.slice(0, LONGEST)} `.replace(/[\s\p{C}]+/gu, ' ')
    .replace(/\((\p{L}{1,3})\)(?=\p{L})/gu, '$1') // "(G)I-DLE"
    .replace(/\bM\/V\b/gi, 'MV');

// A title in its `parts`, "Rihanna" and "Needed Me", each perhaps with a second
// name in another script, and what else it `says`, in brackets or about guests.
function readTitle(title) {
    const says = [];
    const brackets = [];
    const whole = tidy(title);
    const pieces = whole
        .replace(BRACKETS, (_, round, square) => `${MARK}${brackets.push(round ?? square) - 1}${MARK} `)
        .replace(CREDITS, (credits) => {
            // The brackets behind a guest are not about him.
            const [guest, behind] = [0, 1].map((odd) => credits.split(MARK).filter((_, n) => n % 2 === odd));
            says.push(guest.join(' '));
            return ` ${behind.map((n) => MARK + n + MARK).join(' ')} `;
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
        if (text) parts.push({ text, others });
    }
    // "Full Video: Tum Hi Ho | Arijit Singh", but also "Madonna - Music".
    const telling = parts.filter(({ text }) => !wordsOf(text).every((word) => DESCRIBES.has(word)));
    if (telling.length > 1) return { parts: telling, says };
    return { parts: parts.length > 0 ? parts : [{ text: whole.trim(), others: [] }], says };
}

// "Needed Me Official Video" may be the song, or a name with a description
// behind it: every key it may go by, and what was cut off for it.
function keysOf(text) {
    const words = wordsOf(text);
    const keys = [{ key: keyOf(text, words), cut: '' }];
    for (let end = words.length - 1; end > 0; end--) {
        const word = words[end];
        const isVersion = [word, words[end + 1] || ''].some(isVersionWord); // "Needed Me Piano Version"
        if (!(DESCRIBES.has(word) || KINDS.has(word) || isVersion || (word === 'song' && DESCRIBES.has(words[end - 1])))) break;
        // Which version is said before the word: "Quiero Ver" is a name.
        if (!VERSION.has(word)) keys.push({ key: words.slice(0, end).join(''), cut: words.slice(end).join(' ') });
    }
    return keys;
}

// Every artist that a part may name, alone or together, and the `rest` of it:
// "Tyler, The Creator" is one, "Lady Gaga, Bruno Mars" are two.
function artistsIn(text) {
    const pieces = text.split(BETWEEN_NAMES);
    const count = (pieces.length + 1) / 2;
    const names = [];
    for (let size = count; size > 0; size--) {
        for (let from = 0; from + size <= count; from++) {
            const run = pieces.slice(2 * from, 2 * (from + size) - 1).join('');
            const rest = [...pieces.slice(0, 2 * from), ...pieces.slice(2 * (from + size) - 1)].join('');
            for (const name of [run, ...byScript(run)]) names.push({ key: artistKey(name), rest });
        }
    }
    return names;
}

// What a video says: who may have made the song, and what it may be called,
// each time with what was `cut` off for it and what else stands `besides`.
function readVideo({ title, channelTitle }) {
    const { parts, says } = readTitle(title);
    const words = wordsOf(tidy(title));
    const channel = artistOf(channelTitle || '');
    const artists = new Map();
    const songs = [];
    for (let from = 0; from < parts.length; from++) {
        // A name with quotes or a dash in it stands in several parts.
        for (let to = from; to < Math.min(parts.length, from + 4); to++) {
            const text = parts.slice(from, to + 1).map((part) => part.text).join(' ');
            const others = parts.slice(from, to + 1).flatMap((part) => part.others);
            for (const { key, rest } of from === to ? [text, ...others].flatMap(artistsIn) : [{ key: artistKey(text), rest: '' }]) {
                if (!artists.has(key)) artists.set(key, { from, to, rest });
            }
            // "晴天 Sunny Day" is called 晴天. "Play 我呸" is not called Play.
            const halves = from === to ? byScript(text).filter((half) => NOT_LATIN.test(half)) : [];
            songs.push(...keysOf(text).map((song) => ({ ...song, besides: others, from, to })),
                ...[...others, ...halves].map((name) => ({ key: keyOf(name), cut: '', besides: [text, ...others], from, to })));
        }
    }
    return {
        parts: parts.map(({ text, others }, n) => ({ text, others, n, ...whatItSays(text) })), says: says.map((text) => ({ key: keyOf(text), ...whatItSays(text) })),
        artists, songs, words, isOfficial: words.some((word) => OFFICIAL.has(word)),
        channel: [channel, ...byScript(channel)].map((name) => artistKey(name)), channelWords: wordsOf(channel),
    };
}

// The song on a channel "… - Topic". YouTube writes under it who made it and
// what it is from: "Needed Me · Rihanna", "ANTI", "Producer: Mustard".
function readSound(snippet) {
    const [title, about] = [snippet.title.slice(0, LONGEST), (snippet.description || '').slice(0, 1000)];
    const [, credits = '', album = ''] = about.match(/^Provided to YouTube by [^\n]*\n\s*([^\n]+)(?:\n\s*([^\n℗]+))?/) || [];
    const artist = snippet.channelTitle.replace(/ - Topic$/, '').slice(0, LONGEST);
    // "Needed Me - Live", "Umbrella (feat. JAY-Z)": the name comes first.
    const says = [];
    const [first, ...behind] = tidy(title).replace(CREDITS, (all) => { says.push(all); return ' '; }).split(/ [-–—] /);
    const name = first.replace(BRACKETS, (_, round, square) => {
        const text = round ?? square;
        if (belongsToName(text)) return ` ${text} `;
        says.push(text);
        return ' ';
    });
    const names = [name, ...says.filter((text) => isNameToo(text, name))];
    const said = [...says, ...behind].filter((text) => !names.includes(text)).map(whatItSays);
    const titled = wordsOf(title);
    const known = [...new Set([...titled, ...wordsOf(`${artist} ${about}`)])];
    // "Release - Topic" has songs of anybody.
    const isSomebody = (one) => !/^(?:Release|Various Artists)?$/.test(one);
    const credited = credits.split(' · ').slice(1, MOST).filter(isSomebody);
    const artists = [...new Set([...[artist].filter(isSomebody), ...credited].map((one) => artistKey(one)))];
    return {
        artists, own: [artist, ...credited.slice(0, 1)].map((one) => artistKey(one)),
        called: names.map((one) => ({ key: keyOf(one), words: wordsOf(one) })), keys: [...names, title].map((one) => keyOf(one)),
        kinds: kindsOf(said), names: said.flatMap((one) => (one.isSource ? [] : one.names)), guests: said.flatMap((one) => one.guests.flat()),
        // A concert, although the title does not say so: "Love Of My Life" on "Live Killers".
        isFromOther: whatItSays(album).kinds.some((kind) => !said.some(({ kinds }) => kinds.includes(kind))),
        isKnown: (word) => has(known, word), isTitled: (word) => has(titled, word),
    };
}

// "Needed Me by Rihanna", and where the artist is not `named` elsewhere also
// "Rick Astley Never Gonna Give You Up" and "Needed Me Rihanna". But on the
// channel of BTS "Run BTS" is a name.
function withoutArtist(text, artist, isNamed, isChannel) {
    const words = wordsOf(text).slice(0, LONGEST / 2);
    const songs = [];
    for (let n = 1; n < words.length; n++) {
        const isBy = words[n - 1] === 'by';
        if (!isNamed && artistKey('', words.slice(0, n)) === artist) songs.push(words.slice(n));
        if ((isBy || !(isNamed || isChannel)) && artistKey('', words.slice(n)) === artist) songs.push(words.slice(0, isBy ? n - 1 : n));
    }
    return songs.flatMap((song) => keysOf(song.join(' ')));
}

// Which of two fits tells more: the artist comes first, the sound is really by
// that one, less was cut off for the name of the song, and fewer words stay open.
const compare = (a, b) => b.isArtistFirst - a.isArtistFirst || b.isOwn - a.isOwn || a.cut - b.cut || a.open - b.open;

// How well the title of `video` fits the song of `sound`. null if it is not the song.
function fitOf(video, sound) {
    if (!sound.names.every((word) => has(video.words, word))) return null;
    const fits = [];
    for (const artist of sound.artists) {
        const isChannel = video.channel.includes(artist);
        // On the channel of Ennio Morricone it is not an orchestra that plays him.
        if (isChannel && !sound.own.includes(artist)) continue;
        // "椎名林檎 - 罪と罰" on the channel "Sheena Ringo"
        const isInOtherScript = isChannel && !video.parts[0].isVersion && isOtherScript(video.parts[0].text, artist);
        let at = video.artists.get(artist) || (isInOtherScript && { from: 0, to: 0, rest: '' });
        if (at && at.to - at.from + 1 === video.parts.length) at = null; // "Black Sabbath" by Black Sabbath
        if (at && !wordsOf(at.rest).every((word) => SAYS_NOTHING.has(word) || sound.isKnown(word))) return null;
        const songs = [
            ...(at || isChannel ? video.songs : []),
            ...video.parts.flatMap(({ text, others }, n) => withoutArtist(text, artist, at, isChannel)
                .map((song) => ({ ...song, besides: others, from: n, to: n, whole: keyOf(text) }))),
        ];
        for (const song of songs) {
            if ((at && song.from <= at.to && song.to >= at.from) || !has(sound.keys, song.key) || ENDS_NAME.has(song.key)) continue;
            // "Rihanna - Umbrella" by Rihanna is not "Rihanna" by somebody called Umbrella.
            if (!isChannel && video.channel.includes(artistKey(song.key, [song.key]))) continue;
            const open = openWords(video, sound, song, at, video.isOfficial || isChannel);
            if (open === null) continue;
            fits.push({ isArtistFirst: !at || at.from < song.from, isOwn: sound.own.includes(artist), cut: wordsOf(song.cut).length, open, whole: song.whole });
        }
    }
    return fits.sort(compare)[0] || null;
}

// How many words of the title YouTube does not explain under the sound, and
// how many guests of the sound the title does not name. null if it is another
// recording, or probably another song: "Metallica - Master of Puppets -
// Battery" names the album of a song, or a song of the album.
function openWords(video, sound, song, at, isOfficial) {
    const isIn = (n, place) => place && n >= place.from && n <= place.to;
    const rest = video.parts.filter(({ n }) => !isIn(n, song) && !isIn(n, at));
    const asked = [...rest, ...video.says, ...[song.cut, ...song.besides].map(whatItSays)];
    // A remix stays that remix, and nothing becomes one.
    if (kindsOf(asked) !== sound.kinds) return null;

    // "밤편지 (Palette)" names the album: "팔레트 (Palette)" is another song of it.
    const isForeign = (key) => NOT_LATIN.test(key);
    const foreign = [song.key, ...song.besides.flatMap((text) => keysOf(text).map(({ key }) => key))].filter(isForeign);
    const theirs = sound.called.map(({ key }) => key).filter(isForeign);
    if (foreign.length > 0 && theirs.length > 0 && !foreign.some((key) => has(theirs, key))) return null;

    // The title once more in another script: "Ah W Noss / نانسي عجرم - آه ونص".
    const again = rest.filter(({ text }) => isOtherScript(text, song.key));
    // In an official title brackets may say anything, and so may what comes behind
    // song and artist: "Tum Hi Ho (Full Video) | Arijit Singh | Aditya Roy Kapur".
    // In any other it may be a show, a lesson or somebody else who sings.
    const mayStay = (part, word) => isOfficial && !part.isVersion && (part.n === undefined || (at && song.to < at.from && at.to < part.n)
        || (again.length > 1 && again.includes(part)) || (part.n > song.to && has(video.channelWords, word)));
    const isOpen = (word) => !sound.isKnown(word);
    if (asked.some((part) => [...part.names, ...part.guests.flat()].some((word) => isOpen(word) && !mayStay(part, word)))) return null;
    // The producer of a song is no version of it: "(Mustard Mix)".
    if (asked.some((part) => part.isVersion && part.kinds.length === 0 && !part.names.every(sound.isTitled))) return null;

    // "ft. Dizzee Rascal" is another recording than "(feat. El Cata)", and so is
    // one with a guest more. But "Pharrell Williams" is Pharrell.
    if (sound.guests.length > 0 && asked.some(({ guests }) => guests.some((guest) => guest.every(isOpen)))) return null;
    const unnamed = [...sound.called.flatMap(({ words }) => words), ...sound.guests].filter((word) => !has(video.words, word));
    return asked.flatMap(({ words }) => words).filter(isOpen).length + unnamed.length + sound.isFromOther;
}

/**
 * Whether the song of a video that may not play here is worth looking for:
 * the `reason` goes with the pictures, and it is a song for people aged 16 and
 * over. `video` is an item of videos.list.
 */
function mayHaveOther(video, reason = refusalOf(video)) {
    return ['not_embeddable', 'age_restricted'].includes(reason) && video.snippet.categoryId === MUSIC && !isForKids(video) && !isLive(video);
}

/**
 * What to search for to find the song of `video`: "Rihanna Needed Me". Without
 * the guests, whose names bring other uploads to the top.
 */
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
    if (asked.parts.length > MOST) return null;
    const sounds = items
        .filter((item) => item.id !== video.id && / - Topic$/.test(item.snippet.channelTitle) && item.snippet.categoryId === MUSIC && !refusalOf(item))
        .map((item) => ({ item, ...readSound(item.snippet) }));
    const found = sounds.map((sound) => ({ ...sound, fit: fitOf(asked, sound) })).filter(({ fit }) => fit).sort((a, b) => compare(a.fit, b.fit));
    if (found.length === 0) return null;
    const [{ fit, keys, isKnown }] = found;
    const best = found.filter((one) => compare(one.fit, fit) === 0);
    // Two songs that fit equally well: the title does not tell which one it is.
    if (best.some((one) => !one.keys.some((key) => has(keys, key)))) return null;
    // "Run BTS" is a song as well, and not "RUN" by BTS.
    if (fit.whole && sounds.some((sound) => has(sound.keys, fit.whole))) return null;
    // What it does not explain is perhaps another hit: "Reise, Reise (Mein Teil)"
    // that song, and "Despacito ft. Justin Bieber" the remix.
    const isAnother = ({ key, names, guests }) => ![...names, ...guests.flat()].every(isKnown)
        && sounds.some((sound) => has(sound.keys, key) || (guests.length > 0 && guests.flat().every(sound.isKnown) && sound.keys[0] === keys[0]));
    if (asked.says.some(isAnother)) return null;
    return (best.find(({ item }) => !item.contentDetails.regionRestriction) || best[0]).item;
}

module.exports = { MUSIC, mayHaveOther, otherVersion, songSearch };
