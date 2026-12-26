# The Panda House

A browser game that teaches children spoken Mandarin. A family of pandas teaches 110 words and 27 short sentences across twelve rooms. No accounts, no tracking, and it plays offline after the first visit.

Live site: https://ongtguanmy-ai.github.io/the-panda-house/

GitHub Pages publishes the top level of the `main` branch, so a push goes live by itself within a few minutes.

## Two doors

- The small door is for a child who can't read yet. Everything is spoken and shown in pictures.
- The big door adds English, sentences to build, and longer visits.

Progress is saved on the device only. Grown-ups can hold the "Grown-ups" button to check the voice clips, test the microphone, or copy a backup code to another device.

## Changing something

Edit the files at the top level, never the ones in `dist/`. Then run:

    python3 tools/build.py

That rebuilds the sound files, the offline list and `dist/`. Commit everything it changes, or devices that already have the game will keep the old version. `dist/` is a copy holding only the game, for hosts such as Netlify.

To try it on your own computer:

    cd dist && python3 -m http.server 8124

Then open http://localhost:8124.

## What is where

| Folder | What it holds |
| --- | --- |
| `js/words.js` | The words, sentences, riddles and shop items |
| `js/session.js` | What each visit contains and when a word comes back |
| `js/app.js` | The screens and games |
| `js/scenes.js` | All the artwork, drawn in code |
| `js/alive.js` | Panda movement and confetti |
| `js/audio.js`, `js/record.js` | Sound and microphone |
| `check.html` | The Grown-ups page |
| `clips/` | One MP3 per word or line. The build packs these by room |
| `raw/` | The original voice recordings the clips were cut from |
| `tools/` | The build script, plus the scripts that cut the recordings |
| `tests/` | See below |

`js/packs.js`, `sw.js`, `_headers`, `audio/*.bin` and `dist/` are made by the build. Don't edit them by hand.

## Tests

    node --test tests/session.test.js

The browser tests need Python, Playwright and Google Chrome at `/usr/bin/google-chrome`, with `dist/` served on port 8124:

    python3 tests/play.py mic       # also: refused, nomic, nostore, offline, messy
    python3 tests/feel.py           # how quickly taps are answered
    python3 tests/mic.py            # microphone paths

## House rules

- A tap must always do something straight away, even while a voice is playing.
- Never show the English while a child is choosing a picture.
- The small door must never need reading.
- Check the tones of any new recording by ear. Computer voices get some of them wrong, single first-tone words most of all.

## Credits

The voices are computer-made. The fonts are Andika and LXGW WenKai, both under the SIL Open Font License. The licences are in `fonts/`.
