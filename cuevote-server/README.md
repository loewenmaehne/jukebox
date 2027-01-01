# cuevote-server

The server behind cuevote.com. It holds the channels, counts the votes and tells every screen what plays. Clients talk to it over WebSocket.

`cp .env.test .env` creates the settings. `YOUTUBE_API_KEY` is needed to search, `GOOGLE_CLIENT_ID` to sign in. [DEPLOYMENT.md](../DEPLOYMENT.md) describes the other settings. The database `cuevote.db` appears at the first start.

| Command | What it does |
|---|---|
| `npm run dev` | starts the server on port 8080 and restarts it after a change |
| `npm start` | starts it without watching the files |
| `npm test` | runs the tests |
| `npm run lint` | runs ESLint |

Where to look first:

- `index.js` takes the connections and messages, `schemas.js` checks what's in them.
- `Room.js` is a channel, with its playlist, votes and playback.
- `db.js` and `db-worker.js` read and write the SQLite database. Changes to its tables go into [`migrations`](migrations/README.md).
- `guest.js` lets people vote without an account.
- `admin.js` is the interface the operator's tools in `cuevote-mcp` use.
