# cuevote-client

The web app on cuevote.com, built with React, Vite and Tailwind CSS. The Android and iOS apps show the same pages.

`cp .env.test .env` creates the settings. `VITE_GOOGLE_CLIENT_ID` is needed to sign in, and the `VITE_LEGAL_*` lines fill in the legal page.

| Command | What it does |
|---|---|
| `npm run dev` | starts the app on http://localhost:5173; it expects the server on port 8080 |
| `npm run build` | builds the site into `dist` |
| `npm run lint` | runs ESLint |
| `npm run check:i18n` | checks that no language misses a text |

The texts are in `src/contexts/translations/locales`, one file for each of the 35 languages. The browser loads only the one it shows. A new text goes into every file.
