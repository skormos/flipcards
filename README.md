# Flipcards

A flashcard web app backed by a Google Sheet. The Sheet is the card database;
Apps Script serves the study UI straight from it — no hosting, no API keys, no
build step.

## How the Sheet is laid out

One tab per deck. Any tab whose name starts with `_` is internal and won't show
up as a deck.

A deck tab, header in row 1:

| ID | Front | Back | Hint |
|----|-------|------|------|
| _(auto)_ | ¿Dónde está la biblioteca? | Where is the library? | place |

Leave `ID` blank — the app fills it in the first time it reads the row. It's a
stable id rather than a row number so progress survives sorting and deleting
rows. `Hint` is optional.

`_Progress` (created automatically):

| User | DeckId | CardId | Seen | Correct | LastSeen |
|------|--------|--------|------|---------|----------|

`DeckId` is the tab's numeric sheet id, so renaming a deck doesn't orphan its
history.

## Studying

- **space** flip · **→** / **j** know it · **←** / **f** don't know
- **s** reshuffle · **esc** back to the deck list
- On a phone: tap the card to flip, use the buttons to grade.

A miss goes back into the queue about five cards later, so you see it again in
the same session. The session ends when you've gotten every card right once, and
the summary scores you on first-try answers.

Grades are batched and written to `_Progress` every five cards, at the end of a
session, and whenever the tab goes into the background.

## Adding a deck

1. Add a tab to the spreadsheet and name it after the deck.
2. Type `ID`, `Front`, `Back`, `Hint` into row 1 — or run `setUpDeckHeaders`
   from the Apps Script editor to do it for every tab that's missing them.
3. Add rows, then hit **Refresh** in the app.

Deck reads are cached for 60 seconds; **Refresh** bypasses the cache.

## Development

Requires Node ≥ 20 and [clasp](https://github.com/google/clasp).

```sh
npm i -g @google/clasp
bin/clasp-login-minimal.sh  # sign in — see "OAuth scopes" below
clasp push                  # local src/ -> Apps Script
clasp pull                  # Apps Script -> local src/
clasp open-script           # open the editor
```

You also need the Apps Script API enabled once per account, at
<https://script.google.com/home/usersettings>. That's a separate switch from the
OAuth grant — without it `clasp push` fails with a 403 no matter which scopes
you consented to.

### OAuth scopes

Plain `clasp login` requests ten scopes, including `cloud-platform` — full
read/write over every GCP resource on the account. This project needs three:

| Scope | Why |
|-------|-----|
| `script.projects` | create the script, `clasp push` |
| `script.deployments` | `clasp deploy` |
| `drive.file` | create the bound Spreadsheet — per-file access to files this app created, not all of Drive |

`bin/clasp-login-minimal.sh` grants exactly those, plus `userinfo.email` so
`clasp show-authorized-user` can name the account (drop it from the `SCOPES`
array in the script if you don't want it). Verified against the Apps Script API
reference: `projects.updateContent` requires `script.projects`,
`projects.deployments.create` requires `script.deployments`. Notably
`script.webapp.deploy` is *not* needed — that's a scope a script declares about
itself, not one clasp needs.

The consent screen won't let you untick scopes individually, so the trick is
making clasp ask for fewer; see the comments in the script for how.

Not granted, and what you lose: `clasp logs` (`logging.read` + `cloud-platform`),
`clasp enable-api` (`service.management`), and listing your scripts from Drive
(`drive.metadata.readonly`). Read server-side errors in the Apps Script editor's
execution log instead, or re-run `clasp login` plainly if you decide you want
them.

If your Workspace admin restricts third-party apps, consent may be blocked
outright. Either have them allowlist clasp's OAuth client, or use an OAuth
client from your own GCP project — the script passes extra flags through, so
`bin/clasp-login-minimal.sh --creds ~/client_secret.json` works.

`src/*.js` are server files (they appear as `.gs` in the editor); `src/*.html`
are the client.

| File | What's in it |
|------|--------------|
| `Code.js` | `doGet`, and the RPCs the client calls: `getDecks`, `getDeck`, `saveProgress` |
| `Sheets.js` | deck discovery, card reading, ID backfill, caching |
| `Progress.js` | per-user history in `_Progress`, lock-guarded writes |
| `Index.html` | page shell |
| `Styles.html` | CSS, including the 3D flip and light/dark |
| `App.html` | client JS: deck picker, shuffle, study queue, keyboard, flushing |

### Deploying

Access and identity are declared in `src/appsscript.json`:

```json
"webapp": { "executeAs": "USER_DEPLOYING", "access": "DOMAIN" }
```

The app runs as its owner, so viewers study the cards without getting any
access to the spreadsheet — only the owner can edit cards. To tell viewers
apart anyway, the script reads `Session.getActiveUser().getEmail()`, which
Google populates for users in the owner's domain. Anyone outside it falls back
to a per-browser id.

```sh
clasp push
clasp deploy --description "v1"
clasp open-web-app
```

`access: "DOMAIN"` requires a Google Workspace account; it won't deploy from a
personal gmail.
