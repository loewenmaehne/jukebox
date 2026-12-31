# CueVote

CueVote is a party jukebox for songs and videos. One screen plays, and everyone in the room has a say from their own phone: request something, vote it up or down, and the favourite plays next. You don't have to play DJ all night, and nobody grabs your phone to put their song on.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/cuevote-dark.png">
    <img src=".github/images/cuevote-light.png" width="100%" alt="CueVote on a television, playing a video with the lyrics on screen. In front of it a phone with the playlist: seven songs and videos, each with its votes.">
  </picture>
</p>

**[Start at cuevote.com](https://cuevote.com)** or [download the Android app](https://github.com/zienert/cuevote/releases/latest/download/app-release.apk). Guests need neither the app nor an account.

## What it's for

**Party.** Birthday, barbecue or house party: your songs battle for the top spot, and every vote moves them up or down. When nobody can think of anything, Auto-DJ carries on with songs you've already played.

**Karaoke.** Request karaoke versions and vote on what to sing next. The lyrics are right there in the video.

**Video night.** Everyone knows a video the others just have to see. Put music videos, trailers and funny clips on one playlist and watch them together on the TV.

**Friends far away.** Friends in another city can join in too. On a computer or in the Android app they see the same video you do, and their votes count just like yours.

If it's your channel, you make the rules. You can skip or ban a video, approve requests before they go on the playlist, allow music only, and keep the channel private or open it to everyone.

## Good to know

- Songs and videos come from YouTube, so you don't need a music subscription. If you have Apple Music, you can use that for a channel too.
- YouTube can show ads in the videos. CueVote shows none of its own.
- To use a TV, open cuevote.com on a laptop connected to it.
- In a phone's browser you can request and vote. With the Android app you can also watch the video, preview a song before you vote and run a channel of your own.
- CueVote comes in 35 languages.
- CueVote is built for private gatherings. YouTube does not allow its videos to be screened in public or commercial settings (bars, clubs, shops, events), and a music licence does not change that. See the [Terms of Service](https://cuevote.com/legal) and YouTube's own terms.

## How it works

Browsers and apps only send requests and votes. The server checks them, sorts the playlist and sends the result to everyone in the channel over WebSocket, so all screens agree on what's playing. Guests can vote without an account because the server gives each browser a random ID and signs it.

Channels run in memory. SQLite keeps accounts, channels and, every 30 seconds, a copy of each playlist, so a channel carries on after a restart. `update_server.sh` runs the tests before an update goes live, checks the new version and puts the old one back if it doesn't answer.

AI assistants can join in as well. Connect one to `https://mcp.cuevote.com/mcp` and sign in, and it requests songs and votes in your name.

| Folder | What's in it |
|---|---|
| [`cuevote-server`](cuevote-server) | the server: Node.js, WebSocket, SQLite |
| [`cuevote-client`](cuevote-client) | the web app: React, Vite, Tailwind CSS |
| [`android-app`](android-app) | the Android app: the web app in a Kotlin shell, plus a QR scanner |
| [`ios-app`](ios-app) | the iPhone and iPad app in Swift, not released yet |
| [`cuevote-mcp`](cuevote-mcp) | the MCP server for AI assistants and for running the site, in TypeScript |
| [`scripts`](scripts) | licence checks and server set-up |

## Run it yourself

You need Node.js 20.19 or newer, a key for the [YouTube Data API](https://developers.google.com/youtube/v3/getting-started) and a [Google OAuth client ID](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid) that allows `http://localhost` and `http://localhost:5173`.

Set up the server and put the YouTube key and the client ID into the new `.env`:

```bash
git clone https://github.com/zienert/cuevote.git
cd cuevote/cuevote-server
npm install
cp .env.test .env
```

`npm run dev` starts it on port 8080. The web app works the same way in a second terminal, and its `.env` takes the same client ID:

```bash
cd cuevote/cuevote-client
npm install
cp .env.test .env
npm run dev
```

Then open http://localhost:5173. Everything starts without the keys as well, but searching needs the YouTube key and creating a channel needs the Google sign-in.

`npm test` in `cuevote-server` runs the server's tests. [DEPLOYMENT.md](DEPLOYMENT.md) explains how to run CueVote on a server of your own, with nginx, backups and updates.

## Contributing

Bug reports and ideas are welcome as [issues](https://github.com/zienert/cuevote/issues). Please don't send code for now: CueVote has one author, and outside code would need an agreement first. Report a security problem in private, see [SECURITY.md](SECURITY.md).

## Licence

Copyright © 2026 Julian Zienert, hello@cuevote.com

You may read, change and run the code for noncommercial purposes under the [PolyForm Noncommercial License 1.0.0](LICENSE). [NOTICES.md](NOTICES.md) lists the software CueVote builds on.

CueVote is not affiliated with YouTube, Google or Apple.
