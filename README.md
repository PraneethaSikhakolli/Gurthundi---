# Gurthundi

**Read it, remember it forever.** Study English passages with explanations in your language, then practise the words and ideas you want to remember.

[Open Gurthundi](https://gurthundi.vercel.app/) · [Try the Bodyville story](https://gurthundi.vercel.app/#bodyville) · [Sarvam verification](docs/sarvam-verification.md)

Sarvam Year-End Hackathon · Resolution 01 · Read More Books

## Try it in a minute

1. Set **Chapter language** to **Telugu**, then open **Try a sample → 2-min reads → How a city tree cools a street**.
2. Tap **evaporation** to see its meaning, hear it and select **Save word**.
3. Select **Finish & recall**, then open **Review due cards** and answer by text or voice.
4. Open **Library** to see your progress and reading garden.

## Features

**Read**
- Paste text, take a photo, or open a PDF, EPUB, image, TXT or Markdown file. PDF text is read on your device; scanned pages are sent for recognition.
- Dictate notes by voice.
- **Focus Reader** splits long chapters into short sections with word help, audio and concept cards.
- **Quick Explain** gives short notes a concise explanation and one question.
- **Create story** turns passages with at least five facts into five illustrated, narrated scenes (Mystery, Journey or Memory palace) with a quiz.

**Remember**
- **Teach the Owl:** explain what you read, compare it with the source and save missed ideas as review cards.
- Spaced repetition brings saved words, ideas and stories back when they are due.

**Keep the habit**
- A daily goal (1–180 minutes), reading owl, streak badges at 3 and 7 days, and a reading garden you can customise.
- **Study with friends:** private rooms for up to eight readers, with shared goal progress, cheers and a group recall round. Rooms expire after 24 hours.

**Languages:** English, Telugu, Hindi, Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi and Odia. Some controls stay in English.

## Sarvam products used

| Capability | Integration |
| --- | --- |
| PDF and image extraction | Document AI (sarvam-vision-v1) |
| Stories, definitions, feedback and analogies | Token Factory (sarvam-105b) |
| Translation and transliteration | mayura:v1, sarvam-translate:v1, Transliteration |
| Narration and pronunciation | Bulbul (v4-flash, v3 fallback) |
| Dictation and retelling | Dictate (dictate-v1) |
| Voice recall | Saaras (saaras:v4) |
| Story contradiction check | Prism (sarvam-prism) |

Story scenes are checked against the source passage and retried once. If they still fail, the passage stays available in Focus Reader.

## Run locally

Requires Node.js 22.12 or newer, npm and Git.

```sh
git clone https://github.com/PraneethaSikhakolli/Gurthundi---.git gurthundi
cd gurthundi
npm ci
cp -n .env.example .env   # add SARVAM_API_KEY
npm test
npm start
```

Open [localhost:4173](http://localhost:4173). The Bodyville story works without a key. Microphone features need localhost or HTTPS.

`npm test` runs offline. `npm run smoke` and `npm run check:languages -- --full` spend Sarvam credits.

### Deploy on Vercel

Import the repository, use the included `vercel.json` and set `SARVAM_API_KEY` as a server environment variable.

### Study rooms (optional)

1. Create a Supabase project with the Data API enabled.
2. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `ROOM_SERVER_KEY` (a random 32-byte secret) on the server.
3. In [server/rooms.sql](server/rooms.sql), replace both `ROOM_KEY_DIGEST` values with the SHA-256 hex digest of that secret, then run it once in the Supabase SQL editor.

Never commit `.env` or the configured SQL.

## Code map

- `public/domain/`: chunking, reading metrics, scheduling, contracts and samples
- `public/storage/`: saved data and migrations
- `public/ui/`, `public/js/`: reader, recall, story and library views
- `api/`, `server/`: routes, workflows and Sarvam providers

## Limits

| Input | Limit |
| --- | --- |
| PDF (unlocked) | 50 MB, up to 20 consecutive pages at a time, 300,000 extracted characters |
| EPUB (unlocked) | 50 MB, 25 MB expanded markup, 3 MB per markup file |
| Image, TXT, Markdown | 10 MB |
| Quick Explain or story | 6,000 characters (stories need at least 80) |

## Privacy and backup

- Readings, words and history stay in your browser.
- Live features send the relevant text, file or recording to Sarvam. Browser dictation may use a separate speech service.
- Study rooms send your nickname, room details, daily progress, cheers and any takeaways you share to the room service.
- **Library → Backup all** saves your study data. **Restore backup** replaces what is in that browser. EPUB books must be imported again.
